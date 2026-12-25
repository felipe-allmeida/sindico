using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Sindico.Audit.Domain;
using Sindico.Common.Audit;
using Sindico.Common.Tenancy;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.IntegrationTests;

/// <summary>
///     Checks the condos that share a building, the map of its towers, the page of a unit and the creation of a
///     range of units.
/// </summary>
[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class BuildingUnitsTests(ApiFixture api)
{
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private async Task<(HttpClient Manager, Guid CondoId)> NewCondoAsync()
    {
        var email = Mail("sindico");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Torres", email);
        return (await api.LoginAsync(email), condoId);
    }

    private static async Task<JsonElement> JsonAsync(HttpResponseMessage response)
    {
        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static async Task<string?> CodeAsync(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString();

    private static Task<HttpResponseMessage> SaveLayoutAsync(HttpClient client, string word, params object[] parts) =>
        client.PutAsJsonAsync("/units/layout", new { blockWord = word, parts });

    private static async Task<Guid> PersonAsync(HttpClient manager, string name, string? phone = null, string role = "Resident")
    {
        var added = await JsonAsync(await manager.PostAsJsonAsync("/members", new { name, email = Mail("pessoa"), role, phone }));
        return added.GetProperty("userId").GetGuid();
    }

    private static async Task LinkAsync(HttpClient manager, Guid unit, Guid person, string kind = "Owner") =>
        Assert.Equal(HttpStatusCode.NoContent, (await manager.PutAsJsonAsync($"/units/{unit}/residents/{person}", new { kind })).StatusCode);

    private static Guid IdOf(JsonElement map, string number) =>
        map.GetProperty("units").EnumerateArray().Single(u => u.GetProperty("number").GetString() == number).GetProperty("id").GetGuid();

    private async Task<IReadOnlyList<AccessLogEntry>> ReadsAsync(Guid condoId)
    {
        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().Set<AccessLogEntry>().OrderBy(x => x.Id).ToListAsync();
    }

    [Fact]
    public async Task Two_towers_from_101_to_1017_create_340_units_once()
    {
        var (manager, _) = await NewCondoAsync();
        var range = new { blocks = "A, B", first = "101", last = "1017" };

        var plan = await JsonAsync(await manager.PostAsJsonAsync("/units/range/plan", range));
        var before = await JsonAsync(await manager.GetAsync("/units/map"));
        var created = await JsonAsync(await manager.PostAsJsonAsync("/units/range", range));
        var again = await JsonAsync(await manager.PostAsJsonAsync("/units/range", range));
        var map = await JsonAsync(await manager.GetAsync("/units/map?block=b"));

        Assert.Equal((340, 0, true, "Floor", 10), (plan.GetProperty("fresh").GetInt32(), plan.GetProperty("existing").GetInt32(),
            plan.GetProperty("canChooseMode").GetBoolean(), plan.GetProperty("mode").GetString(), plan.GetProperty("floors").GetArrayLength()));
        Assert.Equal(0, before.GetProperty("counts").GetProperty("all").GetInt32());
        Assert.Equal((340, 0), (created.GetProperty("fresh").GetInt32(), created.GetProperty("existing").GetInt32()));
        Assert.Equal((0, 340), (again.GetProperty("fresh").GetInt32(), again.GetProperty("existing").GetInt32()));
        Assert.Equal((340, 340, 0), (map.GetProperty("counts").GetProperty("all").GetInt32(), map.GetProperty("counts").GetProperty("empty").GetInt32(),
            map.GetProperty("counts").GetProperty("missingPhone").GetInt32()));
        Assert.Equal(["A", "B"], map.GetProperty("blocks").EnumerateArray().Select(b => b.GetString()));
        Assert.Equal(("B", 170), (map.GetProperty("block").GetString(), map.GetProperty("units").GetArrayLength()));
        Assert.Equal(("101", "f1"), (map.GetProperty("units")[0].GetProperty("number").GetString(), map.GetProperty("units")[0].GetProperty("group").GetString()));
        Assert.Equal(("1017", "f10"), (map.GetProperty("units")[169].GetProperty("number").GetString(), map.GetProperty("units")[169].GetProperty("group").GetString()));
    }

    [Fact]
    public async Task A_range_that_cannot_be_read_creates_nothing()
    {
        var (manager, _) = await NewCondoAsync();

        var backwards = await manager.PostAsJsonAsync("/units/range", new { first = "201", last = "101" });
        var tooMany = await manager.PostAsJsonAsync("/units/range", new { blocks = "1-30", first = "1", last = "999" });
        var mode = await manager.PostAsJsonAsync("/units/range/plan", new { first = "101", last = "204", mode = "2" });
        var part = await manager.PostAsJsonAsync("/units/range", new { part = "Comercial", first = "1", last = "8" });
        var sequence = await JsonAsync(await manager.PostAsJsonAsync("/units/range/plan", new { first = "101", last = "204", mode = "Sequence", missing = "150, 900" }));

        Assert.Equal((HttpStatusCode.BadRequest, "units.range_backwards"), (backwards.StatusCode, await CodeAsync(backwards)));
        Assert.Equal((HttpStatusCode.BadRequest, "units.too_many"), (tooMany.StatusCode, await CodeAsync(tooMany)));
        Assert.Equal((HttpStatusCode.BadRequest, "units.invalid_range_mode"), (mode.StatusCode, await CodeAsync(mode)));
        Assert.Equal((HttpStatusCode.BadRequest, "units.unknown_part"), (part.StatusCode, await CodeAsync(part)));
        Assert.Equal(("Sequence", 103, "900"), (sequence.GetProperty("mode").GetString(), sequence.GetProperty("fresh").GetInt32(), sequence.GetProperty("outside")[0].GetString()));
        Assert.Equal(0, (await JsonAsync(await manager.GetAsync("/units/map"))).GetProperty("counts").GetProperty("all").GetInt32());
    }

    [Fact]
    public async Task Numbers_out_of_any_pattern_have_no_floor_and_running_numbers_are_split_in_ranges()
    {
        var (manager, _) = await NewCondoAsync();
        (await manager.PostAsJsonAsync("/units", new { block = "A", numbers = new[] { "101", "201", "COB 1", "LOJA 2" } })).EnsureSuccessStatusCode();
        (await manager.PostAsJsonAsync("/units/range", new { blocks = "Casas", first = "1", last = "180" })).EnsureSuccessStatusCode();

        var tower = await JsonAsync(await manager.GetAsync("/units/map?block=A"));
        var houses = await JsonAsync(await manager.GetAsync("/units/map?block=casas"));
        var others = await JsonAsync(await manager.GetAsync("/units/cards?block=A&group="));
        var range = await JsonAsync(await manager.GetAsync("/units/cards?block=CASAS&group=r3"));

        Assert.Equal([("101", "f1"), ("201", "f2"), ("COB 1", ""), ("LOJA 2", "")],
            tower.GetProperty("units").EnumerateArray().Select(u => (u.GetProperty("number").GetString()!, u.GetProperty("group").GetString()!)));
        Assert.Equal(["r0", "r1", "r2", "r3"], houses.GetProperty("units").EnumerateArray().Select(u => u.GetProperty("group").GetString()).Distinct());
        Assert.Equal(["COB 1", "LOJA 2"], others.GetProperty("units").EnumerateArray().Select(u => u.GetProperty("number").GetString()));
        Assert.Equal((30, "151", "180"), (range.GetProperty("total").GetInt32(), range.GetProperty("units")[0].GetProperty("number").GetString(),
            range.GetProperty("units")[29].GetProperty("number").GetString()));
    }

    [Fact]
    public async Task Twelve_towers_of_thirty_floors_open_filter_and_search_without_bringing_everything()
    {
        var (manager, condoId) = await NewCondoAsync();
        var created = await JsonAsync(await manager.PostAsJsonAsync("/units/range", new { blocks = "1-12", first = "101", last = "3024" }));
        var first = await JsonAsync(await manager.GetAsync("/units/map"));
        var (ana, bruno) = (await PersonAsync(manager, "Ána Lúcia Prado", "51 99999-0001"), await PersonAsync(manager, "Bruno Reis"));
        var tenth = await JsonAsync(await manager.GetAsync("/units/map?block=10"));
        await LinkAsync(manager, IdOf(first, "101"), ana);
        await LinkAsync(manager, IdOf(tenth, "3024"), bruno, "Tenant");
        await LinkAsync(manager, IdOf(tenth, "3024"), ana);

        var map = await JsonAsync(await manager.GetAsync("/units/map?block=10"));
        var empty = await JsonAsync(await manager.GetAsync("/units/cards?filter=Empty"));
        var next = await JsonAsync(await manager.GetAsync("/units/cards?filter=Empty&skip=60"));
        var missing = await JsonAsync(await manager.GetAsync("/units/cards?filter=MissingPhone"));
        var byName = await JsonAsync(await manager.GetAsync("/units/cards?q=lucia%20ana"));
        var byNumber = await JsonAsync(await manager.GetAsync("/units/cards?q=3024"));
        var byTower = await JsonAsync(await manager.GetAsync("/units/cards?q=10%20302"));
        var floor = await JsonAsync(await manager.GetAsync("/units/cards?block=10&group=f30"));

        Assert.Equal(8640, created.GetProperty("fresh").GetInt32());
        Assert.Equal(12, first.GetProperty("blocks").GetArrayLength());
        Assert.Equal(["1", "2", "3"], first.GetProperty("blocks").EnumerateArray().Take(3).Select(b => b.GetString()));
        Assert.Equal(("1", 720), (first.GetProperty("block").GetString(), first.GetProperty("units").GetArrayLength()));
        Assert.Equal((8640, 8638, 1), (map.GetProperty("counts").GetProperty("all").GetInt32(), map.GetProperty("counts").GetProperty("empty").GetInt32(),
            map.GetProperty("counts").GetProperty("missingPhone").GetInt32()));
        var top = map.GetProperty("units").EnumerateArray().Single(u => u.GetProperty("number").GetString() == "3024");
        Assert.Equal((2, true, "f30"), (top.GetProperty("people").GetInt32(), top.GetProperty("missingPhone").GetBoolean(), top.GetProperty("group").GetString()));
        Assert.DoesNotContain("Bruno", map.GetRawText());

        Assert.Equal((8638, 60), (empty.GetProperty("total").GetInt32(), empty.GetProperty("units").GetArrayLength()));
        Assert.Equal(("1", "102"), (empty.GetProperty("units")[0].GetProperty("block").GetString(), empty.GetProperty("units")[0].GetProperty("number").GetString()));
        Assert.Equal("314", next.GetProperty("units")[0].GetProperty("number").GetString());
        Assert.Equal("3024", Assert.Single(missing.GetProperty("units").EnumerateArray()).GetProperty("number").GetString());
        Assert.Equal([("1", "101"), ("10", "3024")], byName.GetProperty("units").EnumerateArray().Select(u => (u.GetProperty("block").GetString()!, u.GetProperty("number").GetString()!)));
        Assert.Equal(12, byNumber.GetProperty("total").GetInt32());
        Assert.Equal(6, byTower.GetProperty("total").GetInt32());
        Assert.Equal(24, floor.GetProperty("total").GetInt32());
        var people = floor.GetProperty("units").EnumerateArray().Last().GetProperty("people").EnumerateArray().ToList();
        Assert.Equal([("Bruno Reis", "Tenant", true, true), ("Ána Lúcia Prado", "Owner", false, false)],
            people.Select(p => (p.GetProperty("name").GetString()!, p.GetProperty("kind").GetString()!, p.GetProperty("livesHere").GetBoolean(), p.GetProperty("missingPhone").GetBoolean())));
        Assert.DoesNotContain("99999", floor.GetRawText());
        Assert.DoesNotContain("@", floor.GetRawText());
        Assert.All((await ReadsAsync(condoId)).Where(r => r.Resource == AccessRecords.UnitPeople), r => Assert.DoesNotContain(AccessRecords.Phone, r.Fields));
    }

    [Fact]
    public async Task The_page_of_a_unit_shows_its_people_with_contacts_and_records_the_read()
    {
        var (manager, condoId) = await NewCondoAsync();
        (await manager.PostAsJsonAsync("/units", new { numbers = new[] { "101", "102" } })).EnsureSuccessStatusCode();
        var map = await JsonAsync(await manager.GetAsync("/units/map"));
        var (owner, host) = (await PersonAsync(manager, "Marina Souza", "51 99999-0101"), await PersonAsync(manager, "Temporada Sul"));
        await LinkAsync(manager, IdOf(map, "101"), owner);
        await LinkAsync(manager, IdOf(map, "101"), host, "Operator");
        var before = (await ReadsAsync(condoId)).Count;

        var unit = await JsonAsync(await manager.GetAsync($"/units/{IdOf(map, "101")}"));
        var empty = await JsonAsync(await manager.GetAsync($"/units/{IdOf(map, "102")}"));
        var missing = await manager.GetAsync($"/units/{Guid.NewGuid()}");

        Assert.Equal(("101", "", ""), (unit.GetProperty("number").GetString(), unit.GetProperty("block").GetString(), unit.GetProperty("part").GetString()));
        Assert.Equal([("Temporada Sul", "Operator", true, null), ("Marina Souza", "Owner", false, "5551999990101")],
            unit.GetProperty("people").EnumerateArray().Select(p => (p.GetProperty("name").GetString()!, p.GetProperty("kind").GetString()!,
                p.GetProperty("livesHere").GetBoolean(), p.GetProperty("phone").GetString())));
        Assert.All(unit.GetProperty("people").EnumerateArray(), p => Assert.Equal(("Resident", true), (p.GetProperty("role").GetString(), p.GetProperty("email").GetString()!.Contains('@'))));
        Assert.Empty(empty.GetProperty("people").EnumerateArray());
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
        var read = Assert.Single((await ReadsAsync(condoId)).Skip(before));
        Assert.Equal((AccessRecords.UnitPeople, "api"), (read.Resource, read.Source));
        Assert.Contains(AccessRecords.Phone, read.Fields);
    }

    [Fact]
    public async Task The_condos_of_a_building_are_registered_renamed_and_removed_with_their_units_and_accounts()
    {
        var (manager, _) = await NewCondoAsync();
        (await manager.PostAsJsonAsync("/units", new { numbers = new[] { "101", "102" } })).EnsureSuccessStatusCode();

        var start = await JsonAsync(await manager.GetAsync("/units/layout"));
        var unknown = await manager.PostAsJsonAsync("/units", new { part = "Comercial", numbers = new[] { "1" } });
        var saved = await JsonAsync(await SaveLayoutAsync(manager, "Tower", new { name = "Residencial" }, new { name = " comercial " }, new { name = "Garagem" }));
        var parts = saved.GetProperty("parts").EnumerateArray().ToList();
        var none = await manager.PostAsJsonAsync("/units", new { numbers = new[] { "1" } });
        (await manager.PostAsJsonAsync("/units", new { part = "comercial", numbers = new[] { "1", "2" } })).EnsureSuccessStatusCode();
        (await manager.PostAsJsonAsync("/finance/entries", new { date = api.Today.ToString("yyyy-MM-dd"), amountCents = 1000, category = "Maintenance", description = "Pintura das lojas", supplier = "Tintas Sul", account = "Comercial" })).EnsureSuccessStatusCode();

        var removed = await SaveLayoutAsync(manager, "Tower", new { id = Id(parts[0]), name = "Residencial" }, new { id = Id(parts[2]), name = "Garagem" });
        var single = await SaveLayoutAsync(manager, "Tower");
        var swapped = await JsonAsync(await SaveLayoutAsync(manager, "Tower",
            new { id = Id(parts[1]), name = "Lojas" }, new { id = Id(parts[0]), name = "Comercial" }, new { id = (Guid?)null, name = "Hotel" }));
        var units = (await JsonAsync(await manager.GetAsync("/units"))).EnumerateArray().Select(u => (u.GetProperty("part").GetString()!, u.GetProperty("number").GetString()!)).ToList();
        var statement = await JsonAsync(await manager.GetAsync("/finance/statement"));
        var edited = await manager.PutAsJsonAsync($"/units/{(await JsonAsync(await manager.GetAsync("/units")))[0].GetProperty("id").GetGuid()}", new { part = "Garagem", block = "", number = "101" });

        Assert.Equal(("Block", 0, 2), (start.GetProperty("blockWord").GetString(), start.GetProperty("parts").GetArrayLength(), start.GetProperty("units").GetInt32()));
        Assert.Equal((HttpStatusCode.BadRequest, "units.unknown_part"), (unknown.StatusCode, await CodeAsync(unknown)));
        Assert.Equal("Tower", saved.GetProperty("blockWord").GetString());
        Assert.Equal([("RESIDENCIAL", 2), ("COMERCIAL", 0), ("GARAGEM", 0)], parts.Select(p => (p.GetProperty("name").GetString()!, p.GetProperty("units").GetInt32())));
        Assert.Equal((HttpStatusCode.BadRequest, "units.unknown_part"), (none.StatusCode, await CodeAsync(none)));
        Assert.Equal((HttpStatusCode.Conflict, "units.part_has_units"), (removed.StatusCode, await CodeAsync(removed)));
        Assert.Equal((HttpStatusCode.Conflict, "units.parts_in_use"), (single.StatusCode, await CodeAsync(single)));
        Assert.Equal([("LOJAS", 2), ("COMERCIAL", 2), ("HOTEL", 0)], swapped.GetProperty("parts").EnumerateArray().Select(p => (p.GetProperty("name").GetString()!, p.GetProperty("units").GetInt32())));
        Assert.Equal([("COMERCIAL", "101"), ("COMERCIAL", "102"), ("LOJAS", "1"), ("LOJAS", "2")], units);
        Assert.Equal("LOJAS", Assert.Single(statement.GetProperty("entries").EnumerateArray()).GetProperty("account").GetString());
        Assert.Equal((HttpStatusCode.BadRequest, "units.unknown_part"), (edited.StatusCode, await CodeAsync(edited)));

        static Guid Id(JsonElement part) => part.GetProperty("id").GetGuid();
    }

    [Fact]
    public async Task A_building_goes_back_to_a_single_condo_when_its_units_are_all_in_one()
    {
        var (manager, _) = await NewCondoAsync();
        await ApiFixture.SetPartsAsync(manager, "Residencial", "Comercial");
        (await manager.PostAsJsonAsync("/units", new { part = "Comercial", numbers = new[] { "1" } })).EnsureSuccessStatusCode();
        (await manager.PostAsJsonAsync("/finance/entries", new { date = api.Today.ToString("yyyy-MM-dd"), amountCents = 1000, category = "Maintenance", description = "Pintura", supplier = "Tintas Sul", account = "Residencial" })).EnsureSuccessStatusCode();

        var kept = await SaveLayoutAsync(manager, "Block");
        (await manager.PostAsJsonAsync("/units", new { part = "Residencial", numbers = new[] { "101" } })).EnsureSuccessStatusCode();
        var inUse = await SaveLayoutAsync(manager, "Block");
        var few = await SaveLayoutAsync(manager, "Block", new { name = "Só um" });
        var word = await SaveLayoutAsync(manager, "Casa");

        Assert.Equal((HttpStatusCode.Conflict, "units.part_has_entries"), (kept.StatusCode, await CodeAsync(kept)));
        Assert.Equal((HttpStatusCode.Conflict, "units.parts_in_use"), (inUse.StatusCode, await CodeAsync(inUse)));
        Assert.Equal((HttpStatusCode.BadRequest, "units.parts_too_few"), (few.StatusCode, await CodeAsync(few)));
        Assert.Equal((HttpStatusCode.BadRequest, "units.invalid_block_word"), (word.StatusCode, await CodeAsync(word)));

        var (other, _) = await NewCondoAsync();
        await ApiFixture.SetPartsAsync(other, "Residencial", "Comercial");
        (await other.PostAsJsonAsync("/units", new { part = "Comercial", numbers = new[] { "1" } })).EnsureSuccessStatusCode();
        var back = await JsonAsync(await SaveLayoutAsync(other, "Block"));
        Assert.Equal((0, 1), (back.GetProperty("parts").GetArrayLength(), back.GetProperty("units").GetInt32()));
        Assert.Equal("", (await JsonAsync(await other.GetAsync("/units")))[0].GetProperty("part").GetString());
    }

    [Fact]
    public async Task A_file_that_names_a_new_condo_asks_before_creating_it()
    {
        var (manager, _) = await NewCondoAsync();
        var lines = new[] { new { part = "Residencial", number = "101" }, new { part = "comercial", number = "1" } };

        var check = await JsonAsync(await manager.PostAsJsonAsync("/units/import/check", new { lines }));
        var asked = await manager.PostAsJsonAsync("/units/import", new { lines });
        var mixed = await manager.PostAsJsonAsync("/units/import", new { lines = lines.Append(new { part = "", number = "9" }), createParts = true });
        var saved = await manager.PostAsJsonAsync("/units/import", new { lines, createParts = true });
        var layout = await JsonAsync(await manager.GetAsync("/units/layout"));
        var again = await JsonAsync(await manager.PostAsJsonAsync("/units/import/check", new { lines }));

        Assert.Equal(["RESIDENCIAL", "COMERCIAL"], check.GetProperty("newParts").EnumerateArray().Select(p => p.GetString()));
        Assert.Equal((HttpStatusCode.Conflict, "units.import_new_parts"), (asked.StatusCode, await CodeAsync(asked)));
        Assert.Equal((HttpStatusCode.BadRequest, "units.import_part_required"), (mixed.StatusCode, await CodeAsync(mixed)));
        Assert.Equal(HttpStatusCode.OK, saved.StatusCode);
        Assert.Equal([("RESIDENCIAL", 1), ("COMERCIAL", 1)], layout.GetProperty("parts").EnumerateArray().Select(p => (p.GetProperty("name").GetString()!, p.GetProperty("units").GetInt32())));
        Assert.Empty(again.GetProperty("newParts").EnumerateArray());

        var (old, _) = await NewCondoAsync();
        (await old.PostAsJsonAsync("/units", new { numbers = new[] { "101" } })).EnsureSuccessStatusCode();
        var setup = await old.PostAsJsonAsync("/units/import", new { lines, createParts = true });
        Assert.Equal((HttpStatusCode.Conflict, "units.import_parts_need_setup"), (setup.StatusCode, await CodeAsync(setup)));
    }

    [Fact]
    public async Task A_resident_opens_and_changes_nothing_of_the_units_and_a_counselor_only_reads()
    {
        var (manager, condoId) = await NewCondoAsync();
        var (residentEmail, counselorEmail) = (Mail("morador"), Mail("conselho"));
        await api.AddMemberAsync(condoId, residentEmail, Role.Resident);
        await api.AddMemberAsync(condoId, counselorEmail, Role.Counselor);
        var (resident, counselor) = (await api.LoginAsync(residentEmail), await api.LoginAsync(counselorEmail));
        (await manager.PostAsJsonAsync("/units", new { numbers = new[] { "101" } })).EnsureSuccessStatusCode();
        var unit = IdOf(await JsonAsync(await manager.GetAsync("/units/map")), "101");
        var range = new { first = "201", last = "204" };

        HttpResponseMessage[] refused =
        [
            await resident.GetAsync("/units/layout"), await resident.GetAsync("/units/map"), await resident.GetAsync("/units/cards"),
            await resident.GetAsync($"/units/{unit}"), await SaveLayoutAsync(resident, "Tower"),
            await resident.PostAsJsonAsync("/units/range/plan", range), await resident.PostAsJsonAsync("/units/range", range),
            await counselor.PostAsJsonAsync("/units/range/plan", range), await counselor.PostAsJsonAsync("/units/range", range),
            await SaveLayoutAsync(counselor, "Tower"),
        ];
        HttpResponseMessage[] read =
        [
            await counselor.GetAsync("/units/layout"), await counselor.GetAsync("/units/map"), await counselor.GetAsync("/units/cards"),
            await counselor.GetAsync($"/units/{unit}"),
        ];

        Assert.All(refused, r => Assert.Equal(HttpStatusCode.Forbidden, r.StatusCode));
        Assert.All(read, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));
        Assert.Equal(1, (await JsonAsync(await manager.GetAsync("/units/map"))).GetProperty("counts").GetProperty("all").GetInt32());
        Assert.Equal("Block", (await JsonAsync(await manager.GetAsync("/units/layout"))).GetProperty("blockWord").GetString());
    }
}
