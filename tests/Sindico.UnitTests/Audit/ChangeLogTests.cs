using Sindico.Common.Tenancy;
using System.Text.Json;
using Sindico.Audit.Domain;
using Sindico.Audit.Infrastructure;
using Sindico.Identity.Domain;
using Sindico.UnitTests.Support;
using Microsoft.EntityFrameworkCore;

namespace Sindico.UnitTests.Audit;

public class ChangeLogTests
{
    private readonly Guid _condo = Guid.CreateVersion7();
    private readonly TestDb _db = new();

    private List<ChangeLogEntry> Log()
    {
        using var db = _db.As(_condo);
        return db.Set<ChangeLogEntry>().OrderBy(x => x.At).ToList();
    }

    [Fact]
    public void Creating_a_row_records_who_and_what()
    {
        var actor = Guid.CreateVersion7();
        _db.Audit.ActorUserId = actor;
        var note = new SecretNote { Title = "primeira" };
        using (var db = _db.As(_condo)) { db.Add(note); db.SaveChanges(); }

        var entry = Assert.Single(Log());
        Assert.Equal(nameof(SecretNote), entry.Entity);
        Assert.Equal(note.Id.ToString(), entry.EntityId);
        Assert.Equal("Added", entry.Action);
        Assert.Equal(actor, entry.ActorUserId);
        Assert.Equal("test", entry.Source);
        Assert.Equal(_condo, entry.CondoId);
        Assert.Equal(_db.Clock.GetUtcNow(), entry.At);

        var changes = JsonSerializer.Deserialize<Dictionary<string, JsonElement[]>>(entry.ChangesJson)!;
        Assert.Equal(JsonValueKind.Null, changes["Title"][0].ValueKind);
        Assert.Equal("primeira", changes["Title"][1].GetString());
    }

    [Fact]
    public void Updating_records_only_the_changed_fields_with_old_and_new()
    {
        var note = new SecretNote { Title = "antes" };
        using (var db = _db.As(_condo)) { db.Add(note); db.SaveChanges(); }
        _db.Clock.Advance(TimeSpan.FromSeconds(1));
        using (var db = _db.As(_condo)) { db.Set<SecretNote>().Single().Title = "depois"; db.SaveChanges(); }

        var entry = Log().Last();
        Assert.Equal("Modified", entry.Action);
        var changes = JsonSerializer.Deserialize<Dictionary<string, JsonElement[]>>(entry.ChangesJson)!;
        var only = Assert.Single(changes);
        Assert.Equal("Title", only.Key);
        Assert.Equal("antes", only.Value[0].GetString());
        Assert.Equal("depois", only.Value[1].GetString());
    }

    [Fact]
    public void Sensitive_values_never_reach_the_log()
    {
        var note = new SecretNote { Title = "t", Text = "muito enjoo, pensando em parar" };
        using (var db = _db.As(_condo)) { db.Add(note); db.SaveChanges(); }
        _db.Clock.Advance(TimeSpan.FromSeconds(1));
        using (var db = _db.As(_condo)) { db.Set<SecretNote>().Single().Text = "melhorou"; db.SaveChanges(); }
        _db.Clock.Advance(TimeSpan.FromSeconds(1));
        using (var db = _db.As(_condo)) { db.Remove(db.Set<SecretNote>().Single()); db.SaveChanges(); }

        var log = Log();
        Assert.Equal(["Added", "Modified", "Deleted"], log.Select(x => x.Action));
        Assert.All(log, e =>
        {
            Assert.DoesNotContain("enjoo", e.ChangesJson);
            Assert.DoesNotContain("melhorou", e.ChangesJson);
            Assert.Contains("Text", e.ChangesJson);
            Assert.Contains(ChangeLogInterceptor.Redacted, e.ChangesJson);
        });

        var deleted = JsonSerializer.Deserialize<Dictionary<string, JsonElement[]>>(log[2].ChangesJson)!;
        Assert.Equal("t", deleted["Title"][0].GetString());
        Assert.Equal(JsonValueKind.Null, deleted["Title"][1].ValueKind);
    }

    [Fact]
    public void A_sensitive_field_that_is_empty_is_recorded_as_empty()
    {
        using (var db = _db.As(_condo)) { db.Add(new SecretNote { Title = "t", Text = null }); db.SaveChanges(); }

        var changes = JsonSerializer.Deserialize<Dictionary<string, JsonElement[]>>(Log().Single().ChangesJson)!;
        Assert.Equal(JsonValueKind.Null, changes["Text"][1].ValueKind);
    }

    [Fact]
    public void Saving_without_real_changes_records_nothing()
    {
        using (var db = _db.As(_condo)) { db.Add(new SecretNote { Title = "t" }); db.SaveChanges(); }
        using (var db = _db.As(_condo))
        {
            var note = db.Set<SecretNote>().Single();
            db.Entry(note).State = EntityState.Modified;
            foreach (var p in db.Entry(note).Properties) p.IsModified = false;
            db.SaveChanges();
        }

        Assert.Single(Log());
    }

    [Fact]
    public void Entities_that_are_not_tracked_leave_no_log()
    {
        using (var db = _db.As(_condo)) { db.Add(LoginCode.Issue("a@b.com", "123456", _db.Clock.GetUtcNow())); db.SaveChanges(); }

        Assert.Empty(Log());
    }

    [Fact]
    public void Renaming_a_person_is_logged_under_the_condo_of_the_request()
    {
        var actor = Guid.CreateVersion7();
        var user = new User("a@b.com", "Ana", _db.Clock.GetUtcNow());
        using (var db = _db.As(null)) { db.Add(user); db.SaveChanges(); }
        _db.Audit.ActorUserId = actor;

        using (var db = _db.As(_condo))
        {
            Assert.Null(db.Set<User>().Single(u => u.Id == user.Id).Rename("Ana Paula"));
            db.SaveChanges();
        }

        var entry = Assert.Single(Log());
        Assert.Equal((nameof(User), user.Id.ToString(), "Modified", actor, _condo),
            (entry.Entity, entry.EntityId, entry.Action, entry.ActorUserId, entry.CondoId));
        var changes = JsonSerializer.Deserialize<Dictionary<string, JsonElement[]>>(entry.ChangesJson)!;
        var only = Assert.Single(changes);
        Assert.Equal(("Name", "Ana", "Ana Paula"), (only.Key, only.Value[0].GetString(), only.Value[1].GetString()));
    }

    [Fact]
    public void A_person_changed_outside_any_condo_leaves_no_log()
    {
        var user = new User("a@b.com", "Ana", _db.Clock.GetUtcNow());
        using (var db = _db.As(null))
        {
            db.Add(user);
            db.SaveChanges();
            user.Rename("Ana Paula");
            db.SaveChanges();
        }

        using var anyCondo = _db.As(user.Id);
        Assert.Empty(anyCondo.Set<ChangeLogEntry>());
        Assert.Empty(Log());
    }

    [Fact]
    public async Task Creating_a_condo_is_logged_under_the_condo_itself()
    {
        var condo = new Condo(" Edifício Jacarandá ", _db.Clock.GetUtcNow());
        await using (var db = _db.As(null)) { db.Add(condo); await db.SaveChangesAsync(); }

        using var asCondo = _db.As(condo.Id);
        var entry = Assert.Single(asCondo.Set<ChangeLogEntry>());
        Assert.Equal(nameof(Condo), entry.Entity);
        Assert.Equal(condo.Id, entry.CondoId);
        Assert.Equal("Edifício Jacarandá", condo.Name);
    }

    [Fact]
    public async Task Access_log_records_who_read_which_fields()
    {
        var actor = Guid.CreateVersion7();
        var member = Guid.CreateVersion7();
        _db.Audit.ActorUserId = actor;

        await using (var db = _db.As(_condo))
            await new AccessLog(db, _db.Audit, new TenantContext(), _db.Clock).RecordAsync("member", member, ["report", "photos"], default);

        using var read = _db.As(_condo);
        var entry = Assert.Single(read.Set<AccessLogEntry>());
        Assert.Equal((actor, "member", member, "photos,report", _condo), (entry.ActorUserId!.Value, entry.Resource, entry.ResourceId, entry.Fields, entry.CondoId));
        Assert.Equal(_db.Clock.GetUtcNow(), entry.At);
        Assert.Equal("test", entry.Source);

        using var other = _db.As(Guid.CreateVersion7());
        Assert.Empty(other.Set<AccessLogEntry>());
    }

    [Fact]
    public void Each_record_carries_the_role_and_the_number_of_the_operation()
    {
        (_db.Audit.ActorUserId, _db.Audit.ActorRole) = (Guid.CreateVersion7(), "Staff");
        using (var db = _db.As(_condo))
        {
            db.Add(new SecretNote { Title = "uma" });
            db.Add(new SecretNote { Title = "duas" });
            db.SaveChanges();
            db.Add(new SecretNote { Title = "três" });
            db.SaveChanges();
        }
        var first = _db.Audit.ActionId;
        _db.Audit.ActionId = Guid.CreateVersion7();
        using (var db = _db.As(_condo)) { db.Add(new SecretNote { Title = "outra" }); db.SaveChanges(); }

        var log = Log();
        Assert.All(log, e => Assert.Equal("Staff", e.ActorRole));
        Assert.Equal([first, first, first, _db.Audit.ActionId], log.Select(e => e.ActionId!.Value).OrderBy(id => id == first ? 0 : 1));
        Assert.NotEqual(first, _db.Audit.ActionId);
    }

    [Fact]
    public void Every_operation_starts_with_a_number_of_its_own() =>
        Assert.NotEqual(new Sindico.Common.Audit.AuditContext().ActionId, new Sindico.Common.Audit.AuditContext().ActionId);

    [Theory]
    [InlineData(false, "Manager", "Manager")]
    [InlineData(false, null, null)]
    [InlineData(true, null, Sindico.Common.Audit.AuditRoles.System)]
    [InlineData(true, "Manager", Sindico.Common.Audit.AuditRoles.System)]
    public void What_nobody_asked_for_is_recorded_as_done_by_the_system(bool nobody, string? role, string? recorded)
    {
        (_db.Audit.ActorUserId, _db.Audit.ActorRole) = (nobody ? null : Guid.CreateVersion7(), role);
        using (var db = _db.As(_condo)) { db.Add(new SecretNote { Title = "t" }); db.SaveChanges(); }

        Assert.Equal(recorded, Log().Single().ActorRole);
    }

    [Fact]
    public async Task The_name_is_recorded_whether_the_save_waits_or_not()
    {
        var user = new User("a@b.com", "Ana", _db.Clock.GetUtcNow());
        using (var db = _db.As(null)) { db.Add(user); db.SaveChanges(); }
        var unit = Sindico.Units.Domain.Unit.Create("B", "202", _db.Clock.GetUtcNow()).Value!;
        using (var db = _db.As(_condo)) { db.Add(unit); db.SaveChanges(); }

        await using (var db = _db.As(_condo))
        {
            db.Add(new Sindico.Units.Domain.Occupancy(unit.Id, user.Id, Sindico.Units.Domain.ResidentKind.Tenant, _db.Clock.GetUtcNow()));
            await db.SaveChangesAsync();
        }
        using (var db = _db.As(_condo)) { db.Remove(db.Set<Sindico.Units.Domain.Occupancy>().Single()); db.SaveChanges(); }

        var links = Log().Where(e => e.Entity == "Occupancy").ToList();
        Assert.Equal(["Added", "Deleted"], links.Select(e => e.Action));
        Assert.All(links, e => Assert.Equal(("B 202", "Ana"), (e.Subject, e.PersonName)));
        Assert.Equal("B 202", Log().Single(e => e.Entity == "Unit").Subject);
    }

    [Fact]
    public void The_thing_of_another_condo_never_names_a_record()
    {
        var other = Guid.CreateVersion7();
        var unit = Sindico.Units.Domain.Unit.Create("Z", "9", _db.Clock.GetUtcNow()).Value!;
        using (var db = _db.As(other)) { db.Add(unit); db.SaveChanges(); }

        using (var db = _db.As(_condo))
        {
            db.Add(new Sindico.Units.Domain.Occupancy(unit.Id, Guid.CreateVersion7(), Sindico.Units.Domain.ResidentKind.Owner, _db.Clock.GetUtcNow()));
            db.SaveChanges();
        }

        var link = Log().Single();
        Assert.Equal((null, null), (link.Subject, link.PersonName));
    }

    [Fact]
    public void A_name_longer_than_the_column_is_cut_and_one_already_recorded_is_kept()
    {
        var entry = new ChangeLogEntry(_condo, null, "test", "Notice", "1", "Added", "{}", _db.Clock.GetUtcNow())
            .Name(new string('a', ChangeLogEntry.NameMaxLength + 5), "  ");

        Assert.Equal((ChangeLogEntry.NameMaxLength, null, null), (entry.Subject!.Length, entry.PersonName, entry.ActorRole));
        entry.Name("outro", "Ana", "Staff");
        Assert.Equal((ChangeLogEntry.NameMaxLength, "Ana", "Staff"), (entry.Subject!.Length, entry.PersonName, entry.ActorRole));
        Assert.Equal("Staff", entry.Name(null, "Bia", "Manager").ActorRole);
        Assert.Equal("Ana", entry.PersonName);
    }

    [Fact]
    public void Letters_with_accents_are_recorded_as_written()
    {
        using (var db = _db.As(_condo)) { db.Add(new SecretNote { Title = "Salão às 20h" }); db.SaveChanges(); }

        Assert.Contains("Salão às 20h", Log().Single().ChangesJson);
    }

    [Fact]
    public async Task A_read_of_personal_data_receives_the_role_of_who_read()
    {
        (_db.Audit.ActorUserId, _db.Audit.ActorRole) = (Guid.CreateVersion7(), "Manager");
        await using (var db = _db.As(_condo))
            await new AccessLog(db, _db.Audit, new TenantContext(), _db.Clock).RecordAsync("member", Guid.CreateVersion7(), ["phone", "email"], default);
        _db.Clock.Advance(TimeSpan.FromSeconds(1));
        _db.Audit.ActorUserId = null;
        await using (var db = _db.As(_condo))
            await new AccessLog(db, _db.Audit, new TenantContext(), _db.Clock).RecordAsync("member", Guid.CreateVersion7(), ["email"], default);

        await using var read = _db.As(_condo);
        Assert.Equal(["Manager", Sindico.Common.Audit.AuditRoles.System], read.Set<AccessLogEntry>().OrderBy(x => x.At).Select(x => x.ActorRole));
    }
}
