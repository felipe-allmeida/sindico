using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Building.Domain;
using Sindico.Audit.Domain;
using Sindico.Common.Tenancy;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Sindico.Persistence.Migrations;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.IntegrationTests;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class ObligationCatalogTests(ApiFixture api)
{
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";
    private DateOnly Today => api.Today;
    private static string Iso(DateOnly date) => date.ToString("yyyy-MM-dd");

    private async Task<(Guid CondoId, HttpClient Manager, HttpClient Resident)> NewCondoAsync()
    {
        var (managerEmail, residentEmail) = (Mail("sindico"), Mail("morador"));
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Catálogo", managerEmail);
        await api.AddMemberAsync(condoId, residentEmail, Role.Resident);
        return (condoId, await api.LoginAsync(managerEmail), await api.LoginAsync(residentEmail));
    }

    private static async Task<Guid> CreateAsync(HttpClient client, string title, DateOnly due)
    {
        var response = await client.PostAsJsonAsync("/building/obligations",
            new { title, category = "Inspection", dueDate = Iso(due), recurrenceMonths = 12, notes = "" });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    private sealed record LinkRow(string Title, string? CatalogKey, DateTimeOffset? ClosedAt, DateOnly? DueDate, int LeadDays);

    [Fact]
    public async Task Old_standard_list_obligations_are_linked_to_the_catalog()
    {
        var (condoId, manager, _) = await NewCondoAsync();
        await CreateAsync(manager, "Seguro do prédio", Today.AddDays(40));
        await CreateAsync(manager, "seguro do prédio", Today.AddDays(10));
        await CreateAsync(manager, "Limpeza das caixas d'água", Today.AddDays(90));
        await CreateAsync(manager, "AVCB (alvará dos bombeiros)", Today.AddDays(300));
        await CreateAsync(manager, "Vistoria do telhado", Today.AddDays(20));
        var cancelled = await CreateAsync(manager, "Dedetização", Today.AddDays(5));
        Assert.Equal(HttpStatusCode.OK,
            (await manager.PutAsJsonAsync($"/building/obligations/{cancelled}/cancel", new { reason = "Contrato novo." })).StatusCode);

        await using var scope = api.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await using var transaction = await db.Database.BeginTransactionAsync();
        await db.Database.ExecuteSqlRawAsync(_20261217230949_ObligationCatalog.LinkStandardList);
        var rows = await db.Database.SqlQuery<LinkRow>(
                $"SELECT title, catalog_key, closed_at, due_date, lead_days FROM obligations WHERE condo_id = {condoId}")
            .ToListAsync();
        await transaction.RollbackAsync();

        string? KeyOf(string title, DateOnly due) => rows.Single(r => r.Title == title && r.DueDate == due).CatalogKey;
        Assert.Equal("building-insurance", KeyOf("seguro do prédio", Today.AddDays(10)));
        Assert.Null(KeyOf("Seguro do prédio", Today.AddDays(40)));
        Assert.Equal("water-tank", KeyOf("Limpeza das caixas d'água", Today.AddDays(90)));
        Assert.Equal("fire-permit", KeyOf("AVCB (alvará dos bombeiros)", Today.AddDays(300)));
        Assert.Null(KeyOf("Vistoria do telhado", Today.AddDays(20)));
        Assert.Null(KeyOf("Dedetização", Today.AddDays(5)));
        // A linked obligation warns as early as its catalog item: the fire permit 60 days ahead, the water tank 15.
        Assert.All(rows.Where(r => r.CatalogKey is not null),
            r => Assert.Equal(ObligationCatalog.Find(r.CatalogKey)!.LeadDays, r.LeadDays));
        Assert.Equal(30, rows.Single(r => r.Title == "Vistoria do telhado").LeadDays);
    }

    private static async Task<JsonElement> JsonOf(HttpResponseMessage response, HttpStatusCode expected = HttpStatusCode.OK)
    {
        Assert.Equal(expected, response.StatusCode);
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static async Task<JsonElement> CatalogItemAsync(HttpClient client, string key) =>
        (await JsonOf(await client.GetAsync("/building/obligations/catalog"))).EnumerateArray()
        .Single(i => i.GetProperty("key").GetString() == key);

    private static Task<HttpResponseMessage> AddAsync(HttpClient client, params string[] keys) =>
        client.PostAsJsonAsync("/building/obligations/catalog", new { keys });

    private static async Task<JsonElement[]> OpenWithKeyAsync(HttpClient client, string key) =>
        [.. (await JsonOf(await client.GetAsync("/building/obligations"))).GetProperty("items").EnumerateArray()
            .Where(o => o.GetProperty("catalogKey").GetString() == key && o.GetProperty("state").GetString() != "Closed")];

    [Fact]
    public async Task Answers_saved_at_once_on_a_new_building_all_succeed()
    {
        var (_, manager, _) = await NewCondoAsync();

        var saves = await Task.WhenAll(Enumerable.Range(0, 6).Select(i => manager.PutAsJsonAsync("/building/profile",
            new { hasElevator = true, hasPipedGas = i % 2 == 0, hasGenerator = false, hasPool = false, hasOwnStaff = false })));

        Assert.All(saves, s => Assert.Equal(HttpStatusCode.OK, s.StatusCode));
        Assert.True((await JsonOf(await manager.GetAsync("/building/profile"))).GetProperty("hasElevator").GetBoolean());
    }

    [Fact]
    public async Task The_catalog_follows_the_profile()
    {
        var (_, manager, _) = await NewCondoAsync();

        var before = await CatalogItemAsync(manager, "elevator-ria");
        Assert.False(before.GetProperty("applies").GetBoolean());
        Assert.False(before.GetProperty("chosenByDefault").GetBoolean());
        Assert.Equal(["Elevator"], before.GetProperty("requires").EnumerateArray().Select(r => r.GetString()));
        var profile = await JsonOf(await manager.GetAsync("/building/profile"));
        Assert.False(profile.GetProperty("hasElevator").GetBoolean());

        var saved = await JsonOf(await manager.PutAsJsonAsync("/building/profile",
            new { hasElevator = true, hasPipedGas = false, hasGenerator = false, hasPool = false, hasOwnStaff = true }));
        Assert.True(saved.GetProperty("hasElevator").GetBoolean());
        Assert.True((await JsonOf(await manager.GetAsync("/building/profile"))).GetProperty("hasOwnStaff").GetBoolean());

        var after = await CatalogItemAsync(manager, "elevator-ria");
        Assert.True(after.GetProperty("applies").GetBoolean());
        Assert.True(after.GetProperty("chosenByDefault").GetBoolean());
        Assert.Equal("Practice", after.GetProperty("source").GetString());
        Assert.StartsWith("Elevador:", after.GetProperty("title").GetString());
        var cnpj = await CatalogItemAsync(manager, "setup-cnpj");
        Assert.True(cnpj.GetProperty("applies").GetBoolean());
        Assert.False(cnpj.GetProperty("chosenByDefault").GetBoolean());
        Assert.Equal("Setup", cnpj.GetProperty("stage").GetString());
    }

    [Fact]
    public async Task Adding_from_the_catalog_creates_pending_obligations_once()
    {
        var (_, manager, _) = await NewCondoAsync();

        var created = await JsonOf(await AddAsync(manager, "general-assembly", "fire-permit"));

        Assert.Equal(2, created.GetArrayLength());
        var ago = created.EnumerateArray().Single(o => o.GetProperty("catalogKey").GetString() == "general-assembly");
        var permit = created.EnumerateArray().Single(o => o.GetProperty("catalogKey").GetString() == "fire-permit");
        Assert.Equal("Pending", ago.GetProperty("state").GetString());
        Assert.Equal(JsonValueKind.Null, ago.GetProperty("dueDate").ValueKind);
        Assert.Equal(30, ago.GetProperty("leadDays").GetInt32());
        Assert.Equal(60, permit.GetProperty("leadDays").GetInt32());
        Assert.Equal(60, permit.GetProperty("recurrenceMonths").GetInt32());
        Assert.Equal("License", permit.GetProperty("category").GetString());
        Assert.Equal("Law", permit.GetProperty("source").GetString());
        Assert.StartsWith("LC 14.376/2013", permit.GetProperty("basis").GetString());
        Assert.StartsWith("Assembleia geral ordinária", ago.GetProperty("title").GetString());

        Assert.Equal(0, (await JsonOf(await AddAsync(manager, "general-assembly", "fire-permit"))).GetArrayLength());
        var list = await JsonOf(await manager.GetAsync("/building/obligations"));
        Assert.Equal(2, list.GetProperty("pending").GetInt32());
        Assert.Equal(2, list.GetProperty("open").GetInt32());
        Assert.Equal("Pending", list.GetProperty("items")[0].GetProperty("state").GetString());
        Assert.True((await CatalogItemAsync(manager, "general-assembly")).GetProperty("inAgenda").GetBoolean());
    }

    private static Task<HttpResponseMessage> OnboardAsync(HttpClient client, bool elevator) =>
        client.PostAsJsonAsync("/building/onboarding",
            new { hasElevator = elevator, hasPipedGas = false, hasGenerator = false, hasPool = true, hasOwnStaff = false });

    [Fact]
    public async Task The_first_steps_fill_the_agenda_with_what_is_demanded_of_the_building()
    {
        var (_, manager, resident) = await NewCondoAsync();
        Assert.Equal(HttpStatusCode.Forbidden, (await OnboardAsync(resident, true)).StatusCode);
        Assert.False((await JsonOf(await manager.GetAsync("/building/profile"))).GetProperty("onboarded").GetBoolean());
        await JsonOf(await AddAsync(manager, "fire-permit"));
        var insurance = (await JsonOf(await AddAsync(manager, "building-insurance")))[0].GetProperty("id").GetGuid();
        await JsonOf(await manager.PutAsJsonAsync($"/building/obligations/{insurance}/cancel", new { reason = "Contratado pela construtora." }));

        var added = (await JsonOf(await OnboardAsync(manager, true))).GetProperty("added").GetInt32();

        var profile = await JsonOf(await manager.GetAsync("/building/profile"));
        Assert.True(profile.GetProperty("onboarded").GetBoolean());
        Assert.True(profile.GetProperty("hasElevator").GetBoolean());
        var demanded = ObligationCatalog.Items.Where(i => ObligationCatalog.Demanded(i, Equipment.Elevator | Equipment.Pool)).Select(i => i.Key).ToList();
        Assert.Equal(demanded.Count - 2, added);
        var monthly = Assert.Single(await OpenWithKeyAsync(manager, "elevator-maintenance"));
        Assert.Equal(("Pending", 1), (monthly.GetProperty("state").GetString(), monthly.GetProperty("recurrenceMonths").GetInt32()));
        Assert.Single(await OpenWithKeyAsync(manager, "fire-permit"));
        // What the team cancelled stays out, and so do practices and items of a new building.
        Assert.Empty(await OpenWithKeyAsync(manager, "building-insurance"));
        Assert.Empty(await OpenWithKeyAsync(manager, "pool"));
        Assert.Empty(await OpenWithKeyAsync(manager, "setup-cnpj"));

        Assert.Equal(0, (await JsonOf(await OnboardAsync(manager, true))).GetProperty("added").GetInt32());
    }

    [Fact]
    public async Task First_steps_sent_twice_at_once_create_each_obligation_once()
    {
        var (_, manager, _) = await NewCondoAsync();

        var responses = await Task.WhenAll(OnboardAsync(manager, true), OnboardAsync(manager, true));

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));
        Assert.Single(await OpenWithKeyAsync(manager, "elevator-maintenance"));
        Assert.Single(await OpenWithKeyAsync(manager, "fire-permit"));
    }

    [Fact]
    public async Task Pending_obligations_are_listed_first_by_title()
    {
        var (_, manager, _) = await NewCondoAsync();
        await CreateAsync(manager, "Vistoria do telhado", Today.AddDays(3));
        await JsonOf(await AddAsync(manager, "water-tank", "general-assembly"));

        var titles = (await JsonOf(await manager.GetAsync("/building/obligations"))).GetProperty("items").EnumerateArray()
            .Select(o => o.GetProperty("title").GetString()).ToList();

        Assert.Equal(3, titles.Count);
        Assert.StartsWith("Assembleia", titles[0]);
        Assert.StartsWith("Caixa d'água", titles[1]);
        Assert.Equal("Vistoria do telhado", titles[2]);
    }

    [Fact]
    public async Task Two_adds_at_once_create_each_key_once()
    {
        var (_, manager, _) = await NewCondoAsync();

        var responses = await Task.WhenAll(AddAsync(manager, "general-assembly"), AddAsync(manager, "general-assembly"), AddAsync(manager, "general-assembly"));

        Assert.All(responses, r => Assert.Contains(r.StatusCode, new[] { HttpStatusCode.OK, HttpStatusCode.Conflict }));
        Assert.Single(await OpenWithKeyAsync(manager, "general-assembly"));
    }

    [Fact]
    public async Task Adds_refused_by_a_concurrent_one_leave_nothing_in_the_change_log()
    {
        var (condoId, manager, _) = await NewCondoAsync();

        await Task.WhenAll(Enumerable.Range(0, 6).Select(_ => AddAsync(manager, "general-assembly", "water-tank")));

        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var stored = (await db.Set<Sindico.Building.Domain.Obligation>().AsNoTracking().Select(o => o.Id).ToListAsync())
            .Select(id => id.ToString()).ToHashSet();
        var logged = await db.Set<ChangeLogEntry>().AsNoTracking()
            .Where(e => e.Entity == "Obligation").Select(e => e.EntityId).ToListAsync();
        Assert.Equal(2, stored.Count);
        Assert.Equal(stored.Order(), logged.Order());
    }

    [Fact]
    public async Task A_cancelled_catalog_obligation_can_come_back()
    {
        var (_, manager, _) = await NewCondoAsync();
        var pool = (await JsonOf(await AddAsync(manager, "pool")))[0].GetProperty("id").GetGuid();
        await JsonOf(await manager.PutAsJsonAsync($"/building/obligations/{pool}/cancel", new { reason = "A piscina foi desativada." }));

        var item = await CatalogItemAsync(manager, "pool");
        Assert.False(item.GetProperty("inAgenda").GetBoolean());
        Assert.Equal("A piscina foi desativada.", item.GetProperty("cancelReason").GetString());

        var again = await JsonOf(await AddAsync(manager, "pool"));
        Assert.Equal(1, again.GetArrayLength());
        Assert.NotEqual(pool, again[0].GetProperty("id").GetGuid());
        var back = await CatalogItemAsync(manager, "pool");
        Assert.True(back.GetProperty("inAgenda").GetBoolean());
        Assert.Equal(JsonValueKind.Null, back.GetProperty("cancelReason").ValueKind);
    }

    [Fact]
    public async Task An_unknown_key_refuses_the_whole_request()
    {
        var (_, manager, _) = await NewCondoAsync();

        var unknown = await AddAsync(manager, "general-assembly", "nope");
        var empty = await AddAsync(manager);

        Assert.Equal(HttpStatusCode.BadRequest, unknown.StatusCode);
        Assert.Equal("building.unknown_catalog_item", (await unknown.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString());
        Assert.Equal(HttpStatusCode.BadRequest, empty.StatusCode);
        Assert.Equal("building.nothing_chosen", (await empty.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString());
        Assert.Empty(await OpenWithKeyAsync(manager, "general-assembly"));
    }

    [Fact]
    public async Task The_due_date_of_a_pending_obligation_is_set_once()
    {
        var (_, manager, _) = await NewCondoAsync();
        var id = (await JsonOf(await AddAsync(manager, "general-assembly")))[0].GetProperty("id").GetGuid();

        var dated = await JsonOf(await manager.PutAsJsonAsync($"/building/obligations/{id}/due-date", new { dueDate = Iso(Today.AddDays(10)) }));
        var again = await manager.PutAsJsonAsync($"/building/obligations/{id}/due-date", new { dueDate = Iso(Today.AddDays(90)) });

        Assert.Equal("DueSoon", dated.GetProperty("state").GetString());
        Assert.Equal(Iso(Today.AddDays(10)), dated.GetProperty("dueDate").GetString());
        Assert.Equal(HttpStatusCode.Conflict, again.StatusCode);
        Assert.Equal("building.obligation_not_pending", (await again.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString());
    }

    [Fact]
    public async Task An_obligation_takes_its_own_lead_days()
    {
        var (_, manager, _) = await NewCondoAsync();

        var created = await JsonOf(await manager.PostAsJsonAsync("/building/obligations",
            new { title = "Laudo", category = "Inspection", dueDate = Iso(Today.AddDays(45)), recurrenceMonths = 12, notes = "", leadDays = 60 }),
            HttpStatusCode.Created);
        var plain = await JsonOf(await manager.PostAsJsonAsync("/building/obligations",
            new { title = "Outro", category = "Inspection", dueDate = Iso(Today.AddDays(45)), recurrenceMonths = 12, notes = "" }),
            HttpStatusCode.Created);
        var tooLong = await manager.PostAsJsonAsync("/building/obligations",
            new { title = "Laudo", category = "Inspection", dueDate = Iso(Today.AddDays(45)), recurrenceMonths = 12, notes = "", leadDays = 181 });

        Assert.Equal(("DueSoon", 60), (created.GetProperty("state").GetString(), created.GetProperty("leadDays").GetInt32()));
        Assert.Equal(("Ok", 30), (plain.GetProperty("state").GetString(), plain.GetProperty("leadDays").GetInt32()));
        Assert.Equal(HttpStatusCode.BadRequest, tooLong.StatusCode);
    }

    [Fact]
    public async Task A_resident_cannot_read_the_catalog_nor_change_the_profile_nor_date_an_obligation()
    {
        var (_, manager, resident) = await NewCondoAsync();
        var pending = (await JsonOf(await AddAsync(manager, "general-assembly")))[0].GetProperty("id").GetGuid();

        Assert.Equal(HttpStatusCode.Forbidden, (await resident.GetAsync("/building/obligations/catalog")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await AddAsync(resident, "general-assembly")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.PutAsJsonAsync("/building/profile",
            new { hasElevator = true, hasPipedGas = false, hasGenerator = false, hasPool = false, hasOwnStaff = false })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await resident.GetAsync("/building/profile")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.PutAsJsonAsync($"/building/obligations/{pending}/due-date", new { dueDate = Today.AddDays(30) })).StatusCode);
    }
}
