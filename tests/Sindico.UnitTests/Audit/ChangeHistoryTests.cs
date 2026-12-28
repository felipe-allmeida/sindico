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

    /// <summary>
    ///     Saves a change as one operation of its own, a minute before the next.
    /// </summary>
    private void Save(Action<Sindico.Persistence.AppDbContext> change)
    {
        _db.Audit.ActionId = Guid.CreateVersion7();
        using (var db = _db.As(_condo)) { change(db); db.SaveChanges(); }
        _db.Clock.Advance(TimeSpan.FromMinutes(1));
    }

    private static ChangeFilter Only(
        string? entity = null, string? text = null, string? role = null, string? action = null, DateOnly? from = null, DateOnly? to = null) =>
        new(new AuditPeriod(from, to), role is null ? [] : [role], entity is null ? [] : [entity], action is null ? [] : [action], text);

    private async Task<ChangePage> PageAsync(ChangeFilter filter, int skip = 0, int take = 50)
    {
        await using var db = _db.As(_condo);
        return await new ChangeHistory(db, new MemberDirectory(db)).ReadAsync(filter, skip, take, default);
    }

    private async Task<IReadOnlyList<RecordedChange>> ReadAsync(string? entity = null, int skip = 0, int take = 50) =>
        (await PageAsync(Only(entity), skip, take)).Items;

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

        var page = await new ChangeHistory(other, new MemberDirectory(other)).ReadAsync(ChangeFilter.Everything, 0, 50, default);
        Assert.Equal((0, 0), (page.Total, page.Items.Count));
    }

    [Fact]
    public async Task A_search_finds_what_is_far_from_the_first_page_and_counts_every_match()
    {
        Published("Falta de água na quinta");
        for (var i = 0; i < 30; i++) Published($"Aviso {i}");

        var page = await PageAsync(Only(text: "Falta de água"), take: 20);
        Assert.Equal((1, "Falta de água na quinta"), (page.Total, Assert.Single(page.Items).Subject));

        var all = await PageAsync(ChangeFilter.Everything, skip: 20, take: 20);
        Assert.Equal((31, 11), (all.Total, all.Items.Count));
        Assert.Equal(0, (await PageAsync(Only(text: "Nada disso"))).Total);
    }

    [Fact]
    public async Task A_search_looks_at_who_did_it_at_the_person_and_at_the_values()
    {
        var (paula, marina) = (Person("Paula Teixeira"), Person("Marina Souza"));
        _db.Audit.ActorUserId = paula.Id;
        Save(db => db.Add(new Membership(_condo, marina.Id, Role.Resident, _db.Clock.GetUtcNow())));
        _db.Audit.ActorUserId = marina.Id;
        var area = CommonArea.Create("Salão", "8h às 22h", null, false, "", _db.Clock.GetUtcNow()).Value!;
        Save(db => db.Add(area));
        Save(db => Assert.Null(db.Set<CommonArea>().Single().Change("Salão", "8h às 20h", null, false, "")));

        Assert.Equal(["Membership"], (await PageAsync(Only(text: "paula téixeira"))).Items.Select(c => c.Entity));
        Assert.Equal(["CommonArea", "CommonArea", "Membership"], (await PageAsync(Only(text: "Marina"))).Items.Select(c => c.Entity));
        Assert.Equal(["Modified"], (await PageAsync(Only(text: "8h às 20h"))).Items.Select(c => c.Action));
    }

    [Fact]
    public async Task A_period_is_cut_at_the_limits_of_the_day_in_the_time_of_the_condo()
    {
        // Midnight in Brasília is 3 in the morning UTC.
        _db.Clock.SetUtcNow(new DateTimeOffset(2026, 12, 10, 2, 59, 0, TimeSpan.Zero));
        Published("Dia nove, 23h59");
        Published("Dia dez, 0h00");
        _db.Clock.SetUtcNow(new DateTimeOffset(2026, 12, 11, 2, 59, 59, TimeSpan.Zero));
        Published("Dia dez, 23h59");
        Published("Dia onze, 0h00");

        var day = new DateOnly(2026, 12, 10);
        Assert.Equal(["Dia dez, 23h59", "Dia dez, 0h00"], (await PageAsync(Only(from: day, to: day))).Items.Select(c => c.Subject));
        Assert.Equal(3, (await PageAsync(Only(from: day))).Total);
        Assert.Equal(["Dia nove, 23h59"], (await PageAsync(Only(to: day.AddDays(-1)))).Items.Select(c => c.Subject));
        Assert.Equal(4, (await PageAsync(Only(to: DateOnly.MaxValue))).Total);
    }

    [Fact]
    public async Task What_one_operation_did_to_many_things_is_one_line()
    {
        var first = Unit.Create("A", "101", _db.Clock.GetUtcNow()).Value!;
        Save(db =>
        {
            db.Add(first);
            for (var n = 102; n <= 128; n++) db.Add(Unit.Create("A", n.ToString(), _db.Clock.GetUtcNow()).Value!);
            db.Add(Notice.Publish("Unidades novas", "Texto", Guid.CreateVersion7(), _db.Clock.GetUtcNow()).Value!);
        });
        Published("Outro dia");

        var page = await PageAsync(ChangeFilter.Everything);
        Assert.Equal(3, page.Total);
        Assert.Equal([("Notice", 1), ("Notice", 1), ("Unit", 28)], page.Items.Select(c => (c.Entity, c.Count)));
        var units = page.Items[2];
        Assert.Equal((null, null, false), (units.EntityId, units.Subject, units.Removed));
        Assert.Empty(units.Fields);
        Assert.Equal(page.Items[1].ActionId, units.ActionId);
        Assert.NotEqual(page.Items[0].ActionId, units.ActionId);

        // A search inside the operation counts only what it finds.
        var found = Assert.Single((await PageAsync(Only(text: "A 101"))).Items);
        Assert.Equal((1, "A 101", first.Id.ToString()), (found.Count, found.Subject, found.EntityId));
    }

    [Fact]
    public async Task Old_records_without_the_number_of_the_operation_stay_one_line_each()
    {
        Save(db =>
        {
            db.Add(Unit.Create("A", "1", _db.Clock.GetUtcNow()).Value!);
            db.Add(Unit.Create("A", "2", _db.Clock.GetUtcNow()).Value!);
        });
        await using (var db = _db.As(_condo))
        {
            foreach (var entry in db.Set<ChangeLogEntry>()) db.Entry(entry).Property(nameof(ChangeLogEntry.ActionId)).CurrentValue = null;
            await db.SaveChangesAsync();
        }

        var page = await PageAsync(ChangeFilter.Everything);
        Assert.Equal(2, page.Total);
        Assert.All(page.Items, c => Assert.Equal((1, null), (c.Count, c.ActionId)));
        Assert.Equal(["A 1", "A 2"], page.Items.Select(c => c.Subject).Order());
    }

    [Fact]
    public async Task The_same_thing_saved_twice_by_one_operation_shows_the_first_before_and_the_last_after()
    {
        var area = CommonArea.Create("Salão", "8h às 22h", null, false, "", _db.Clock.GetUtcNow()).Value!;
        Save(db => db.Add(area));
        _db.Audit.ActionId = Guid.CreateVersion7();
        await using (var db = _db.As(_condo))
        {
            var saved = db.Set<CommonArea>().Single();
            Assert.Null(saved.Change("Salão", "8h às 20h", null, false, ""));
            await db.SaveChangesAsync();
            _db.Clock.Advance(TimeSpan.FromSeconds(1));
            Assert.Null(saved.Change("Salão de festas", "8h às 18h", null, false, ""));
            await db.SaveChangesAsync();
        }

        var page = await PageAsync(Only(action: "Modified"));
        var line = Assert.Single(page.Items);
        Assert.Equal((1, 1, "Salão de festas"), (page.Total, line.Count, line.Subject));
        Assert.Equal(
            [new FieldChange("Hours", "8h às 22h", "8h às 18h"), new FieldChange("Name", "Salão", "Salão de festas")],
            line.Fields.OrderBy(f => f.Field));
    }

    [Fact]
    public async Task What_was_removed_is_marked_in_every_line_about_it()
    {
        var kept = Published("Fica");
        var gone = Published("Sai");
        Save(db => db.Remove(db.Set<Notice>().Single(n => n.Id == gone.Id)));

        var lines = (await ReadAsync()).Select(c => (c.Subject, c.Action, c.Removed, c.EntityId)).ToList();
        Assert.Equal(
            [("Sai", "Deleted", true, gone.Id.ToString()), ("Sai", "Added", true, gone.Id.ToString()), ("Fica", "Added", false, kept.Id.ToString())],
            lines);
    }

    [Fact]
    public async Task The_role_is_the_one_held_when_the_change_was_made()
    {
        var person = Person("Cláudio");
        (_db.Audit.ActorUserId, _db.Audit.ActorRole) = (person.Id, "Resident");
        Published("Como morador");
        _db.Audit.ActorRole = "Counselor";
        Published("Como conselheiro");
        (_db.Audit.ActorUserId, _db.Audit.ActorRole) = (null, null);
        Published("Sozinho");

        Assert.Equal(
            [("Sozinho", AuditRoles.System), ("Como conselheiro", "Counselor"), ("Como morador", "Resident")],
            (await ReadAsync()).Select(c => (c.Subject, c.ActorRole)));
        Assert.Equal(["Como morador"], (await PageAsync(Only(role: "Resident"))).Items.Select(c => c.Subject));
        Assert.Equal(["Sozinho"], (await PageAsync(Only(role: AuditRoles.System))).Items.Select(c => c.Subject));
        Assert.Equal(0, (await PageAsync(Only(role: "Manager"))).Total);

        var both = new ChangeFilter(new AuditPeriod(null, null), ["Resident", "Counselor"], [], [], null);
        Assert.Equal(2, (await PageAsync(both)).Total);
    }

    [Fact]
    public async Task The_action_is_cut_on_the_server()
    {
        var notice = Published("Portão");
        Save(db => Assert.Null(db.Set<Notice>().Single(n => n.Id == notice.Id).Withdraw(_db.Clock.GetUtcNow())));
        Save(db => db.Remove(db.Set<Notice>().Single()));

        Assert.Equal(["Added"], (await PageAsync(Only(action: "Added"))).Items.Select(c => c.Action));
        Assert.Equal(["Deleted"], (await PageAsync(Only(action: "Deleted"))).Items.Select(c => c.Action));
        Assert.Equal(0, (await PageAsync(Only(action: "Nothing"))).Total);
    }

    [Fact]
    public async Task What_was_removed_or_cancelled_is_one_action_and_what_was_only_changed_is_another()
    {
        var notice = Published("Portão");
        Save(db => Assert.Null(db.Set<Notice>().Single(n => n.Id == notice.Id).Withdraw(_db.Clock.GetUtcNow())));
        var today = Sindico.Common.Time.CondoCalendar.Today(_db.Clock);
        var area = CommonArea.Create("Salão", "8h às 22h", null, false, "", _db.Clock.GetUtcNow()).Value!;
        Save(db => db.Add(area));
        Save(db => Assert.Null(db.Set<CommonArea>().Single().Change("Salão", "8h às 20h", null, false, "")));
        var entry = Sindico.Finance.Domain.LedgerEntry.Create(today, "Pintura", "Maintenance", 48000, null, null, Guid.CreateVersion7(), today, _db.Clock.GetUtcNow()).Value!;
        Save(db => db.Add(entry));
        Save(db => Assert.Null(db.Set<Sindico.Finance.Domain.LedgerEntry>().Single().Void("Lançado duas vezes", Guid.CreateVersion7(), _db.Clock.GetUtcNow())));
        Save(db => db.Remove(db.Set<Notice>().Single()));

        Assert.Equal(
            [("Notice", "Deleted"), ("LedgerEntry", "Modified"), ("Notice", "Modified")],
            (await PageAsync(Only(action: ChangeActions.Ended))).Items.Select(c => (c.Entity, c.Action)));
        Assert.Equal([("CommonArea", "Modified")], (await PageAsync(Only(action: ChangeActions.Changed))).Items.Select(c => (c.Entity, c.Action)));
        Assert.Equal(3, (await PageAsync(Only(action: "Modified"))).Total);

        var two = new ChangeFilter(new AuditPeriod(null, null), [], [], ["Added", ChangeActions.Ended], null);
        Assert.Equal(6, (await PageAsync(two)).Total);
    }

    [Fact]
    public async Task A_choice_that_became_cancelled_is_a_cancellation_only_in_its_own_kind_of_thing()
    {
        var today = Sindico.Common.Time.CondoCalendar.Today(_db.Clock);
        var area = CommonArea.Create("Salão", "8h às 22h", null, true, "", _db.Clock.GetUtcNow()).Value!;
        Save(db => db.Add(area));
        var booking = Reservation.Ask(area, Guid.CreateVersion7(), today.AddDays(2), null, null, today, _db.Clock.GetUtcNow()).Value!;
        Save(db => db.Add(booking));
        Save(db => Assert.Null(db.Set<Reservation>().Single().Cancel(null, _db.Clock.GetUtcNow(), today, byTeam: false)));

        Assert.Equal([("Reservation", "Modified")], (await PageAsync(Only(action: ChangeActions.Ended))).Items.Select(c => (c.Entity, c.Action)));
        Assert.Equal(0, (await PageAsync(Only(action: ChangeActions.Changed))).Total);
    }

    [Fact]
    public async Task A_value_is_found_as_the_screen_writes_it()
    {
        var today = new DateOnly(2026, 12, 5);
        var entry = Sindico.Finance.Domain.LedgerEntry.Create(today.AddDays(-15), "Material elétrico", "Maintenance", 31000, null, null, Guid.CreateVersion7(), today, _db.Clock.GetUtcNow()).Value!;
        Save(db => db.Add(entry));
        Published("Aviso de R$ 12 e nada mais");

        Assert.Equal(["LedgerEntry"], (await PageAsync(Only(text: "R$ 310,00"))).Items.Select(c => c.Entity));
        Assert.Equal(["LedgerEntry"], (await PageAsync(Only(text: "310,00"))).Items.Select(c => c.Entity));
        Assert.Equal(["LedgerEntry"], (await PageAsync(Only(text: "20/11/2026"))).Items.Select(c => c.Entity));
        Assert.Equal(0, (await PageAsync(Only(text: "R$ 31,00"))).Total);
        Assert.Equal(["Notice"], (await PageAsync(Only(text: "R$ 12"))).Items.Select(c => c.Entity));
    }

    [Fact]
    public async Task Who_left_and_what_was_renamed_keep_the_name_of_that_time()
    {
        var person = Person("Sérgio Pinto");
        Save(db => db.Add(new Membership(_condo, person.Id, Role.Resident, _db.Clock.GetUtcNow())));
        Save(db => db.Remove(db.Set<Membership>().Single()));
        await using (var db = _db.As(null))
        {
            db.Set<User>().Single(u => u.Id == person.Id).Rename("Outro Nome");
            await db.SaveChangesAsync();
        }

        var changes = await ReadAsync("Membership");
        Assert.Equal(["Deleted", "Added"], changes.Select(c => c.Action));
        Assert.All(changes, c => Assert.Equal("Sérgio Pinto", c.PersonName));
    }

    [Fact]
    public async Task A_search_never_finds_what_is_left_out()
    {
        var marina = Person("Marina");
        _db.Audit.ActorUserId = marina.Id;
        var survey = Survey.Open("Como estamos?", Guid.CreateVersion7(), _db.Clock.GetUtcNow()).Value!;
        Save(db => db.Add(survey));
        Save(db => db.Add(survey.Answer(null, 1, "muito ruim", marina.Id, _db.Clock.GetUtcNow()).Value!));

        Assert.Equal(0, (await PageAsync(Only(text: "muito ruim"))).Total);
        Assert.Equal(["Survey"], (await PageAsync(Only(text: "Marina"))).Items.Select(c => c.Entity));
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
