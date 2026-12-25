using Sindico.Audit.Domain;
using Sindico.Audit.Infrastructure;
using Sindico.Building.Domain;
using Sindico.Common.Audit;
using Sindico.Identity.Domain;
using Sindico.Identity.Infrastructure;
using Sindico.Service.Domain;
using Sindico.Units.Domain;
using Sindico.Common.Tenancy;
using Sindico.UnitTests.Support;

namespace Sindico.UnitTests.Audit;

public class ChangeNamesTests
{
    private readonly Guid _condo = Guid.CreateVersion7();
    private readonly TestDb _db = new();

    private void Save(Action<Sindico.Persistence.AppDbContext> change)
    {
        _db.Audit.ActionId = Guid.CreateVersion7();
        using (var db = _db.As(_condo)) { change(db); db.SaveChanges(); }
        _db.Clock.Advance(TimeSpan.FromMinutes(1));
    }

    private User Person(string name)
    {
        var user = new User($"{Guid.NewGuid():N}@exemplo.test", name, _db.Clock.GetUtcNow());
        using var db = _db.As(null);
        db.Add(user);
        db.SaveChanges();
        return user;
    }

    private sealed record Kept(Guid Id, string? Subject, string? PersonName, string? ActorRole);

    private List<Kept> Recorded()
    {
        using var db = _db.As(_condo);
        return [.. db.Set<ChangeLogEntry>().OrderBy(e => e.At).ThenBy(e => e.Id).AsEnumerable().Select(e => new Kept(e.Id, e.Subject, e.PersonName, e.ActorRole))];
    }

    /// <summary>
    ///     Leaves every record as the ones written before the names, the role and the number of the operation were kept.
    /// </summary>
    private void MakeOld()
    {
        using var db = _db.As(_condo);
        foreach (var entry in db.Set<ChangeLogEntry>())
        {
            foreach (var name in new[] { nameof(ChangeLogEntry.ActionId), nameof(ChangeLogEntry.Subject), nameof(ChangeLogEntry.PersonName), nameof(ChangeLogEntry.ActorRole) })
                db.Entry(entry).Property(name).CurrentValue = null;
        }
        foreach (var read in db.Set<AccessLogEntry>()) db.Entry(read).Property(nameof(AccessLogEntry.ActorRole)).CurrentValue = null;
        db.SaveChanges();
    }

    private async Task RunAsync()
    {
        await using var db = _db.As(_condo);
        await new ChangeNames(db, new MemberDirectory(db)).HandleAsync(new OldAuditRecords(), default);
    }

    [Fact]
    public async Task Old_records_receive_the_names_the_new_ones_are_written_with()
    {
        var (paula, marina) = (Person("Paula"), Person("Marina"));
        Save(db => db.Add(new Membership(_condo, paula.Id, Role.Manager, _db.Clock.GetUtcNow())));
        (_db.Audit.ActorUserId, _db.Audit.ActorRole) = (paula.Id, "Manager");

        var unit = Unit.Create("A", "101", _db.Clock.GetUtcNow(), "RESIDENCIAL").Value!;
        Save(db => db.Add(unit));
        Save(db => db.Add(new Membership(_condo, marina.Id, Role.Resident, _db.Clock.GetUtcNow())));
        Save(db => db.Add(new Occupancy(unit.Id, marina.Id, ResidentKind.Owner, _db.Clock.GetUtcNow())));
        var notice = Notice.Publish("Portão em conserto", "Texto", paula.Id, _db.Clock.GetUtcNow()).Value!;
        Save(db => db.Add(notice));
        Save(db => Assert.Null(db.Set<Notice>().Single().Withdraw(_db.Clock.GetUtcNow())));
        Save(db => db.Set<User>().Single(u => u.Id == marina.Id).Rename("Marina Souza"));
        Save(db => db.Remove(db.Set<Occupancy>().Single()));
        Save(db => db.Remove(db.Set<Notice>().Single()));
        var written = Recorded();
        Assert.Contains(written, k => k.Subject == "RESIDENCIAL A 101" && k.PersonName == "Marina");

        MakeOld();
        Assert.All(Recorded(), k => Assert.Equal((null, null, null), (k.Subject, k.PersonName, k.ActorRole)));
        await RunAsync();

        // The person is named as she is called now: the name of that time was not kept by the old records.
        var expected = written.Select(k => k with { PersonName = k.PersonName == "Marina" ? "Marina Souza" : k.PersonName }).ToList();
        Assert.Equal(expected, Recorded());
    }

    [Fact]
    public async Task The_role_given_to_old_records_is_the_one_held_now()
    {
        var (stays, left) = (Person("Fica"), Person("Saiu"));
        Save(db => db.Add(new Membership(_condo, stays.Id, Role.Counselor, _db.Clock.GetUtcNow())));
        (_db.Audit.ActorUserId, _db.Audit.ActorRole) = (stays.Id, "Resident");
        Save(db => db.Add(Notice.Publish("De quem ficou", "Texto", stays.Id, _db.Clock.GetUtcNow()).Value!));
        (_db.Audit.ActorUserId, _db.Audit.ActorRole) = (left.Id, "Staff");
        Save(db => db.Add(Notice.Publish("De quem saiu", "Texto", left.Id, _db.Clock.GetUtcNow()).Value!));
        await using (var db = _db.As(_condo))
        {
            await new AccessLog(db, _db.Audit, new TenantContext(), _db.Clock).RecordAsync("member", stays.Id, ["email"], default);
            _db.Audit.ActorUserId = stays.Id;
            await new AccessLog(db, _db.Audit, new TenantContext(), _db.Clock).RecordAsync("member", left.Id, ["email"], default);
        }
        (_db.Audit.ActorUserId, _db.Audit.ActorRole) = (null, null);
        Save(db => db.Add(Notice.Publish("De ninguém", "Texto", stays.Id, _db.Clock.GetUtcNow()).Value!));

        MakeOld();
        await RunAsync();

        await using var read = _db.As(_condo);
        var roles = read.Set<ChangeLogEntry>().Where(e => e.Entity == "Notice").ToDictionary(e => e.Subject!, e => e.ActorRole);
        Assert.Equal(("Counselor", null, AuditRoles.System), (roles["De quem ficou"], roles["De quem saiu"], roles["De ninguém"]));
        var reads = read.Set<AccessLogEntry>().ToDictionary(e => e.ResourceId, e => e.ActorRole);
        Assert.Equal((null, "Counselor"), (reads[stays.Id], reads[left.Id]));
    }

    [Fact]
    public async Task What_is_already_recorded_is_never_changed_and_new_records_are_left_alone()
    {
        var actor = Person("Paula");
        (_db.Audit.ActorUserId, _db.Audit.ActorRole) = (actor.Id, "Manager");
        Save(db => db.Add(Notice.Publish("Antigo", "Texto", actor.Id, _db.Clock.GetUtcNow()).Value!));
        MakeOld();
        Save(db => db.Add(Notice.Publish("Novo", "Texto", actor.Id, _db.Clock.GetUtcNow()).Value!));
        var survey = Survey.Open("Como estamos?", actor.Id, _db.Clock.GetUtcNow()).Value!;
        Save(db => db.Add(survey));
        Save(db => db.Add(survey.Answer(null, 1, "ruim", actor.Id, _db.Clock.GetUtcNow()).Value!));

        await RunAsync();
        var once = Recorded();
        await RunAsync();

        Assert.Equal(once, Recorded());
        // Who left the condo has no role now; the new record keeps the one it was written with.
        Assert.Equal([("Antigo", null), ("Novo", "Manager"), ("Como estamos?", "Manager"), (null, "Manager")], once.Select(k => (k.Subject, k.ActorRole)));
    }

    [Fact]
    public async Task Many_old_records_are_named_in_more_than_one_batch()
    {
        Save(db =>
        {
            for (var n = 0; n < ChangeNames.Batch + 20; n++) db.Add(Unit.Create("A", n.ToString(), _db.Clock.GetUtcNow()).Value!);
        });
        MakeOld();

        await RunAsync();

        var named = Recorded();
        Assert.Equal(ChangeNames.Batch + 20, named.Count);
        Assert.All(named, k => Assert.StartsWith("A ", k.Subject));
        Assert.All(named, k => Assert.Equal(AuditRoles.System, k.ActorRole));
    }
}
