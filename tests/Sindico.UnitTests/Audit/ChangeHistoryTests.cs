using Sindico.Audit.Domain;
using Sindico.Audit.Infrastructure;
using Sindico.Building.Domain;
using Sindico.Common.Audit;
using Sindico.Identity.Domain;
using Sindico.Identity.Infrastructure;
using Sindico.Service.Domain;
using Sindico.Units.Domain;
using Sindico.UnitTests.Support;

namespace Sindico.UnitTests.Audit;

public class ChangeHistoryTests
{
    private readonly Guid _condo = Guid.CreateVersion7();
    private readonly TestDb _db = new();

    private void Save(Action<Sindico.Persistence.AppDbContext> change)
    {
        using (var db = _db.As(_condo)) { change(db); db.SaveChanges(); }
        _db.Clock.Advance(TimeSpan.FromMinutes(1));
    }

    private async Task<IReadOnlyList<RecordedChange>> ReadAsync(string? entity = null, int skip = 0, int take = 50)
    {
        await using var db = _db.As(_condo);
        return await new ChangeHistory(db, new MemberDirectory(db)).ReadAsync(entity, skip, take, default);
    }

    private Notice Published(string title)
    {
        var notice = Notice.Publish(title, "Texto do aviso", Guid.CreateVersion7(), _db.Clock.GetUtcNow()).Value!;
        Save(db => db.Add(notice));
        return notice;
    }

    private User Person(string name)
    {
        var user = new User($"{Guid.NewGuid():N}@exemplo.test", name, _db.Clock.GetUtcNow());
        using var db = _db.As(null);
        db.Add(user);
        db.SaveChanges();
        return user;
    }

    [Fact]
    public async Task What_was_created_is_listed_with_its_name_and_who_did_it()
    {
        var actor = Person("Paula");
        _db.Audit.ActorUserId = actor.Id;
        Published("Portão em conserto");

        var change = Assert.Single(await ReadAsync());
        Assert.Equal(("Notice", "Added", "Portão em conserto"), (change.Entity, change.Action, change.Subject));
        Assert.Equal((actor.Id, "Paula", "test"), (change.ActorUserId!.Value, change.ActorName, change.Source));
        Assert.Empty(change.Fields);
    }

    [Fact]
    public async Task An_edit_names_the_thing_although_its_name_did_not_change()
    {
        var notice = Published("Portão em conserto");
        Save(db => Assert.Null(db.Set<Notice>().Single(n => n.Id == notice.Id).Withdraw(_db.Clock.GetUtcNow())));

        var change = (await ReadAsync())[0];
        Assert.Equal(("Modified", "Portão em conserto"), (change.Action, change.Subject));
        var field = Assert.Single(change.Fields);
        Assert.Equal((nameof(Notice.WithdrawnAt), true, false), (field.Field, field.Before is null, field.After is null));
    }

    [Fact]
    public async Task Each_change_carries_the_name_the_thing_had_after_it()
    {
        var user = Person("Ana");
        Save(db => db.Set<User>().Single(u => u.Id == user.Id).Rename("Ana Paula"));
        Save(db => db.Set<User>().Single(u => u.Id == user.Id).Rename("Ana Paula Reis"));

        Assert.Equal(["Ana Paula Reis", "Ana Paula"], (await ReadAsync()).Select(c => c.Subject));
    }

    [Fact]
    public async Task A_removed_link_still_says_which_person_and_which_unit()
    {
        var person = Person("Marina");
        var unit = Unit.Create("A", "101", _db.Clock.GetUtcNow(), "RESIDENCIAL").Value!;
        Save(db => db.Add(unit));
        var link = new Occupancy(unit.Id, person.Id, ResidentKind.Owner, _db.Clock.GetUtcNow());
        Save(db => db.Add(link));
        Save(db => db.Remove(db.Set<Occupancy>().Single()));

        var changes = await ReadAsync();
        Assert.Equal(["Deleted", "Added", "Added"], changes.Select(c => c.Action));
        Assert.All(changes.Take(2), c => Assert.Equal(("Occupancy", "RESIDENCIAL A 101", "Marina"), (c.Entity, c.Subject, c.PersonName)));
        Assert.Equal(new FieldChange("Kind", null, "Owner"), Assert.Single(changes[1].Fields));
        Assert.Equal(new FieldChange("Kind", "Owner", null), Assert.Single(changes[0].Fields));
    }

    [Fact]
    public async Task A_choice_is_given_by_name_and_not_by_number()
    {
        var person = Person("Marina");
        Save(db => db.Add(new Membership(_condo, person.Id, Role.Staff, _db.Clock.GetUtcNow())));

        var change = Assert.Single(await ReadAsync());
        Assert.Equal("Marina", change.PersonName);
        Assert.Equal(new FieldChange("Role", null, "Staff"), Assert.Single(change.Fields));
    }

    [Fact]
    public async Task Employee_history_shows_the_name_and_job_function_after_removal()
    {
        var employee = new Employee(_condo, _db.Clock.GetUtcNow());
        Assert.Null(employee.Update("Ana", "ana@exemplo.test", null, "Caretaker", null, false));
        Save(db => db.Add(employee));
        Save(db => Assert.Null(db.Set<Employee>().Single().Update("Ana", "ana@exemplo.test", null, "Doorman", null, false)));
        Save(db => db.Remove(db.Set<Employee>().Single()));

        var changes = await ReadAsync("Employee");
        Assert.Equal(["Deleted", "Modified", "Added"], changes.Select(c => c.Action));
        Assert.All(changes, c => Assert.Equal("Ana", c.Subject));
        Assert.Equal(new FieldChange(nameof(Employee.JobFunction), "Doorman", null), Assert.Single(changes[0].Fields));
        Assert.Equal(new FieldChange(nameof(Employee.JobFunction), "Caretaker", "Doorman"), Assert.Single(changes[1].Fields));
        Assert.Equal(new FieldChange(nameof(Employee.JobFunction), null, "Caretaker"), Assert.Single(changes[2].Fields));
    }

    [Fact]
    public async Task Who_answered_a_survey_never_leaves_the_log()
    {
        _db.Audit.ActorUserId = Person("Marina").Id;
        var survey = Survey.Open("Como estamos?", Guid.CreateVersion7(), _db.Clock.GetUtcNow()).Value!;
        Save(db => db.Add(survey));
        Save(db => db.Add(survey.Answer(null, 1, "ruim", _db.Audit.ActorUserId.Value, _db.Clock.GetUtcNow()).Value!));

        Assert.Equal(["Survey"], (await ReadAsync()).Select(c => c.Entity));
        Assert.Empty(await ReadAsync("SurveyAnswer"));
    }

    [Fact]
    public async Task The_kind_and_the_page_are_cut_on_the_server_newest_first()
    {
        Published("Um");
        Save(db => db.Add(Unit.Create("", "1", _db.Clock.GetUtcNow()).Value!));
        Published("Dois");

        Assert.Equal(["Dois", "Um"], (await ReadAsync("Notice")).Select(c => c.Subject));
        Assert.Equal(["1"], (await ReadAsync(skip: 1, take: 1)).Select(c => c.Subject));
        Assert.Empty(await ReadAsync("Nothing"));
    }

    [Fact]
    public async Task Another_condo_reads_none_of_it()
    {
        Published("Portão");
        await using var other = _db.As(Guid.CreateVersion7());

        Assert.Empty(await new ChangeHistory(other, new MemberDirectory(other)).ReadAsync(null, 0, 50, default));
    }

    /// <summary>
    ///     Verifies that every entity whose changes are recorded is either shown in the audit or left out on purpose.
    /// </summary>
    [Fact]
    public void Every_recorded_entity_is_shown_or_left_out_on_purpose()
    {
        using var db = _db.As(_condo);
        var recorded = db.Model.GetEntityTypes().Select(e => e.ClrType)
            .Where(t => typeof(IChangeTracked).IsAssignableFrom(t) && t != typeof(SecretNote)).Select(t => t.Name).Order().ToList();

        Assert.Equal(recorded, ChangeCatalog.Shown.Keys.Concat(ChangeCatalog.LeftOut.Keys).Order());
        Assert.Contains("SurveyAnswer", ChangeCatalog.LeftOut.Keys);
    }

    /// <summary>
    ///     Verifies that the catalog names only properties that exist, so a renamed property does not empty the audit.
    /// </summary>
    [Fact]
    public void The_catalog_names_only_properties_that_exist()
    {
        using var db = _db.As(_condo);
        var types = db.Model.GetEntityTypes().GroupBy(e => e.ClrType.Name).ToDictionary(g => g.Key, g => g.First());

        foreach (var (entity, kind) in ChangeCatalog.Shown)
        {
            string?[] named = [.. kind.Name, kind.ParentKey, kind.PersonKey];
            Assert.All(named.OfType<string>(), p => Assert.True(types[entity].FindProperty(p) is not null, $"{entity}.{p}"));
            if (kind.Parent is { } parent) Assert.Contains(parent, ChangeCatalog.Shown.Keys);
        }
    }
}
