using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Sindico.IntegrationTests;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class AdminTests(ApiFixture api)
{
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private static async Task<JsonElement> CondoAsync(HttpClient admin, Guid id) =>
        (await admin.GetFromJsonAsync<JsonElement>("/admin/condos")).EnumerateArray()
        .Single(c => c.GetProperty("id").GetString() == id.ToString());

    [Fact]
    public async Task The_administrator_named_in_the_configuration_signs_in_without_belonging_to_a_condo()
    {
        var anonymous = api.Anonymous();
        (await anonymous.PostAsJsonAsync("/auth/request-code", new { email = ApiFixture.AdminEmail })).EnsureSuccessStatusCode();

        var response = await anonymous.PostAsJsonAsync("/auth/verify-code",
            new { email = ApiFixture.AdminEmail, code = api.Emails.LastCodeFor(ApiFixture.AdminEmail) });
        var session = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Admin", session.GetProperty("role").GetString());
        Assert.Equal(JsonValueKind.Null, session.GetProperty("condoId").ValueKind);
    }

    [Fact]
    public async Task The_administrator_sees_every_condo_with_its_manager_people_and_units()
    {
        var managerEmail = Mail("sindica");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Figueira", managerEmail);
        await api.AddMemberAsync(condoId, Mail("morador"), Identity.Domain.Role.Resident);
        var manager = await api.LoginAsync(managerEmail);
        (await manager.PostAsJsonAsync("/units", new { block = "A", numbers = new[] { "101", "102", "103" } })).EnsureSuccessStatusCode();
        var (otherId, _) = await api.RegisterCondoAsync("Edifício Pitangueira", Mail("outro"));

        var admin = await api.LoginAsync(ApiFixture.AdminEmail);
        var condo = await CondoAsync(admin, condoId);
        var other = await CondoAsync(admin, otherId);

        Assert.Equal("Edifício Figueira", condo.GetProperty("name").GetString());
        Assert.Equal(["Dono"], condo.GetProperty("managers").EnumerateArray().Select(m => m.GetString()));
        Assert.Equal(2, condo.GetProperty("people").GetInt32());
        Assert.Equal(3, condo.GetProperty("units").GetInt32());
        Assert.Equal(1, other.GetProperty("people").GetInt32());
        Assert.Equal(0, other.GetProperty("units").GetInt32());
    }

    [Fact]
    public async Task The_administrator_creates_a_condo_and_its_manager_signs_in()
    {
        var admin = await api.LoginAsync(ApiFixture.AdminEmail);
        var managerEmail = Mail("nova");

        var created = await admin.PostAsJsonAsync("/admin/condos",
            new { condoName = "Edifício Araçá", managerName = "Nova Síndica", managerEmail });
        var incomplete = await admin.PostAsJsonAsync("/admin/condos",
            new { condoName = " ", managerName = "Alguém", managerEmail = Mail("x") });

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, incomplete.StatusCode);
        var me = await (await api.LoginAsync(managerEmail)).GetFromJsonAsync<JsonElement>("/me");
        Assert.Equal("Edifício Araçá", me.GetProperty("condoName").GetString());
        Assert.Equal("Manager", me.GetProperty("role").GetString());
        Assert.Equal("Nova Síndica", me.GetProperty("name").GetString());
    }

    [Fact]
    public async Task Entering_a_condo_gives_manager_powers_there_and_leaves_a_line_in_its_access_log()
    {
        var managerEmail = Mail("sindica");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Guabiroba", managerEmail);
        var (otherId, _) = await api.RegisterCondoAsync("Edifício Butiá", Mail("outro"));
        var admin = await api.LoginAsync(ApiFixture.AdminEmail);

        var entered = await admin.PostAsJsonAsync($"/admin/condos/{condoId}/enter", new { });
        var session = await entered.Content.ReadFromJsonAsync<JsonElement>();
        var inside = api.Anonymous();
        inside.DefaultRequestHeaders.Authorization = new("Bearer", session.GetProperty("token").GetString());

        var me = await inside.GetFromJsonAsync<JsonElement>("/me");
        Assert.Equal(condoId.ToString(), me.GetProperty("condoId").GetString());
        Assert.Equal("Manager", me.GetProperty("role").GetString());
        (await inside.PostAsJsonAsync("/units", new { block = "", numbers = new[] { "1" } })).EnsureSuccessStatusCode();

        // The people of the condo stay as the manager left them.
        var people = await inside.GetFromJsonAsync<JsonElement>("/members");
        Assert.Single(people.EnumerateArray());

        // The manager of the condo finds the entry; the other condo does not.
        var log = await (await api.LoginAsync(managerEmail)).GetFromJsonAsync<JsonElement>("/audit/access-log");
        var line = Assert.Single(log.EnumerateArray(), l => l.GetProperty("fields").GetString() == "admin_entry");
        Assert.Equal("condo", line.GetProperty("resource").GetString());
        Assert.Equal(condoId.ToString(), line.GetProperty("resourceId").GetString());
        Assert.Equal(me.GetProperty("userId").GetString(), line.GetProperty("actorUserId").GetString());

        // The condo session does not open the administrator screens, and does not reach the other condo.
        Assert.Equal(HttpStatusCode.Forbidden, (await inside.GetAsync("/admin/condos")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await inside.PostAsJsonAsync($"/admin/condos/{otherId}/enter", new { })).StatusCode);
    }

    [Fact]
    public async Task Only_the_administrator_reaches_the_administrator_endpoints()
    {
        var managerEmail = Mail("sindica");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Cerejeira", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        var admin = await api.LoginAsync(ApiFixture.AdminEmail);

        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonymous().GetAsync("/admin/condos")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await manager.GetAsync("/admin/condos")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await manager.PostAsJsonAsync("/admin/condos",
            new { condoName = "X", managerName = "Y", managerEmail = Mail("z") })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await manager.PostAsJsonAsync($"/admin/condos/{condoId}/enter", new { })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.PostAsJsonAsync($"/admin/condos/{Guid.NewGuid()}/enter", new { })).StatusCode);

        // The administrator session itself carries no condo permission.
        Assert.Equal(HttpStatusCode.Forbidden, (await admin.GetAsync("/units")).StatusCode);
    }
}
