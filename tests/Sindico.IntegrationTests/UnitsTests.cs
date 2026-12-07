using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Identity.Domain;

namespace Sindico.IntegrationTests;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class UnitsTests(ApiFixture api)
{
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private async Task<(HttpClient Manager, Guid CondoId)> NewCondoAsync()
    {
        var email = Mail("sindico");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Teste", email);
        return (await api.LoginAsync(email), condoId);
    }

    private static async Task<Guid> AddAsync(HttpClient client, string name, string email, string role)
    {
        var response = await client.PostAsJsonAsync("/members", new { name, email, role });
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("userId").GetGuid();
    }

    [Fact]
    public async Task Manager_creates_units_once_and_sees_them_in_reading_order()
    {
        var (manager, _) = await NewCondoAsync();

        var first = await (await manager.PostAsJsonAsync("/units", new { block = "a", numbers = new[] { "101", "2", "10" } })).Content.ReadFromJsonAsync<JsonElement>();
        var again = await (await manager.PostAsJsonAsync("/units", new { block = " A ", numbers = new[] { "101", "102", "102" } })).Content.ReadFromJsonAsync<JsonElement>();
        var units = await manager.GetFromJsonAsync<JsonElement>("/units");

        Assert.Equal((3, 0), (first.GetProperty("created").GetInt32(), first.GetProperty("alreadyExisting").GetInt32()));
        Assert.Equal((1, 2), (again.GetProperty("created").GetInt32(), again.GetProperty("alreadyExisting").GetInt32()));
        Assert.Equal(["2", "10", "101", "102"], units.EnumerateArray().Select(u => u.GetProperty("number").GetString()));
        Assert.All(units.EnumerateArray(), u => Assert.Equal("A", u.GetProperty("block").GetString()));
    }

    [Fact]
    public async Task Units_need_a_number()
    {
        var (manager, _) = await NewCondoAsync();

        var empty = await manager.PostAsJsonAsync("/units", new { numbers = Array.Empty<string>() });
        var blank = await manager.PostAsJsonAsync("/units", new { numbers = new[] { "101", " " } });

        Assert.Equal(HttpStatusCode.BadRequest, empty.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, blank.StatusCode);
        Assert.Empty((await manager.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray());
    }

    [Fact]
    public async Task Resident_is_linked_to_a_unit_and_sees_only_the_own_unit()
    {
        var (manager, _) = await NewCondoAsync();
        var email = Mail("morador");
        await manager.PostAsJsonAsync("/units", new { numbers = new[] { "301", "302" } });
        var units = await manager.GetFromJsonAsync<JsonElement>("/units");
        var unit301 = units.EnumerateArray().First().GetProperty("id").GetGuid();
        var residentId = await AddAsync(manager, "Marina", email, "Resident");

        var linked = await manager.PutAsJsonAsync($"/units/{unit301}/residents/{residentId}", new { kind = "Tenant" });
        var relinked = await manager.PutAsJsonAsync($"/units/{unit301}/residents/{residentId}", new { kind = "Owner" });
        var resident = await api.LoginAsync(email);
        var mine = await resident.GetFromJsonAsync<JsonElement>("/my/units");
        var dashboard = await manager.GetFromJsonAsync<JsonElement>("/dashboard");

        Assert.Equal(HttpStatusCode.NoContent, linked.StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, relinked.StatusCode);
        var only = Assert.Single(mine.EnumerateArray());
        Assert.Equal(("301", "Owner"), (only.GetProperty("number").GetString(), only.GetProperty("kind").GetString()));
        Assert.Equal((2, 1, 1), (dashboard.GetProperty("units").GetInt32(), dashboard.GetProperty("unitsWithoutResident").GetInt32(), dashboard.GetProperty("residents").GetInt32()));
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.GetAsync("/units")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.GetAsync("/members")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.GetAsync("/dashboard")).StatusCode);

        var removed = await manager.DeleteAsync($"/units/{unit301}/residents/{residentId}");
        Assert.Equal(HttpStatusCode.NoContent, removed.StatusCode);
        Assert.Empty((await resident.GetFromJsonAsync<JsonElement>("/my/units")).EnumerateArray());
        Assert.Equal(HttpStatusCode.NotFound, (await manager.DeleteAsync($"/units/{unit301}/residents/{residentId}")).StatusCode);
    }

    [Fact]
    public async Task A_person_of_another_condo_cannot_be_linked_and_units_do_not_leak()
    {
        var (managerA, _) = await NewCondoAsync();
        var (managerB, _) = await NewCondoAsync();
        await managerA.PostAsJsonAsync("/units", new { numbers = new[] { "11" } });
        var unitA = (await managerA.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray().Single().GetProperty("id").GetGuid();
        var personB = await AddAsync(managerB, "Vizinho", Mail("outro"), "Resident");

        var crossPerson = await managerA.PutAsJsonAsync($"/units/{unitA}/residents/{personB}", new { kind = "Owner" });
        var crossUnit = await managerB.PutAsJsonAsync($"/units/{unitA}/residents/{personB}", new { kind = "Owner" });
        var badKind = await managerB.PutAsJsonAsync($"/units/{unitA}/residents/{personB}", new { kind = "Guest" });

        Assert.Equal(HttpStatusCode.NotFound, crossPerson.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, crossUnit.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, badKind.StatusCode);
        Assert.Empty((await managerB.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray());
    }

    [Fact]
    public async Task Staff_registers_residents_but_only_the_manager_gives_staff_and_manager_roles()
    {
        var (manager, condoId) = await NewCondoAsync();
        var staffEmail = Mail("equipe");
        await api.AddMemberAsync(condoId, staffEmail, Role.Staff);
        var staff = await api.LoginAsync(staffEmail);
        var residentEmail = Mail("morador");

        await AddAsync(staff, "Paulo", residentEmail, "Resident");
        var promote = await staff.PostAsJsonAsync("/members", new { name = "Paulo", email = residentEmail, role = "Manager" });
        var demoteSelf = await manager.PostAsJsonAsync("/members", new { name = "x", email = (await manager.GetFromJsonAsync<JsonElement>("/members")).EnumerateArray().First(m => m.GetProperty("role").GetString() == "Manager").GetProperty("email").GetString(), role = "Resident" });
        var unknown = await manager.PostAsJsonAsync("/members", new { name = "Paulo", email = residentEmail, role = "King" });
        await AddAsync(manager, "Paulo", residentEmail, "Counselor");
        var members = await manager.GetFromJsonAsync<JsonElement>("/members");

        Assert.Equal(HttpStatusCode.Forbidden, promote.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, demoteSelf.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, unknown.StatusCode);
        Assert.Equal(3, members.GetArrayLength());
        Assert.Equal("Counselor", members.EnumerateArray().Single(m => m.GetProperty("email").GetString() == residentEmail).GetProperty("role").GetString());
    }
}

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class MalformedRequestTests(ApiFixture api)
{
    [Fact]
    public async Task A_malformed_body_is_a_bad_request()
    {
        using var body = new StringContent("{", System.Text.Encoding.UTF8, "application/json");

        var response = await api.Anonymous().PostAsync("/auth/request-code", body);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }
}
