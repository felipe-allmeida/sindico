using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Identity.Domain;

namespace Sindico.IntegrationTests;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class EmployeeDirectoryTests(ApiFixture api)
{
    private const string Directory = "/members/employees";
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    [Fact]
    public async Task The_directory_shares_only_opted_in_phones_and_is_scoped_to_the_condo()
    {
        var (managerEmail, otherEmail, residentEmail, employeeEmail) = (Mail("manager"), Mail("other"), Mail("resident"), Mail("worker"));
        var (condo, _) = await api.RegisterCondoAsync("Directory test", managerEmail);
        await api.RegisterCondoAsync("Other directory", otherEmail);
        await api.AddMemberAsync(condo, residentEmail, Role.Resident);
        using var manager = await api.LoginAsync(managerEmail);
        using var resident = await api.LoginAsync(residentEmail);
        using var other = await api.LoginAsync(otherEmail);

        (await manager.PostAsJsonAsync("/units", new { numbers = new[] { "101" } })).EnsureSuccessStatusCode();
        var unitId = Assert.Single((await manager.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray()).GetProperty("id").GetGuid();
        var input = new { name = "Ana Dias", email = employeeEmail, phone = "51 99999-0000", jobFunction = "Caretaker", unitId, showContact = false };
        var created = await manager.PostAsJsonAsync(Directory, input);
        created.EnsureSuccessStatusCode();
        var id = (await created.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        var entry = $"{Directory}/{id}";

        var management = Assert.Single((await manager.GetFromJsonAsync<JsonElement>(Directory)).EnumerateArray());
        Assert.Equal((employeeEmail, "5551999990000", unitId, false), (management.GetProperty("email").GetString(),
            management.GetProperty("phone").GetString(), management.GetProperty("unitId").GetGuid(), management.GetProperty("showContact").GetBoolean()));
        var members = await manager.GetFromJsonAsync<JsonElement>("/members");
        Assert.DoesNotContain(members.EnumerateArray(), m => m.GetProperty("email").GetString() == employeeEmail);

        var contact = Assert.Single((await resident.GetFromJsonAsync<JsonElement>(Directory)).EnumerateArray());
        Assert.Equal(("Ana Dias", "Caretaker"), (contact.GetProperty("name").GetString(), contact.GetProperty("jobFunction").GetString()));
        Assert.Equal(JsonValueKind.Null, contact.GetProperty("phone").ValueKind);
        Assert.False(contact.TryGetProperty("email", out _));
        Assert.False(contact.TryGetProperty("unitId", out _));
        Assert.False(contact.TryGetProperty("showContact", out _));
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonymous().GetAsync(Directory)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.PostAsJsonAsync(Directory, input)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.PutAsJsonAsync(entry, input)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.DeleteAsync(entry)).StatusCode);

        Assert.Empty((await other.GetFromJsonAsync<JsonElement>(Directory)).EnumerateArray());
        Assert.Equal(HttpStatusCode.NotFound, (await other.PostAsJsonAsync(Directory, input)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.PutAsJsonAsync(entry, input)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.DeleteAsync(entry)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await manager.PostAsJsonAsync(Directory, input)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await manager.DeleteAsync($"/units/{unitId}")).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await manager.PutAsJsonAsync(entry, input with { showContact = true })).StatusCode);
        var shared = Assert.Single((await resident.GetFromJsonAsync<JsonElement>(Directory)).EnumerateArray());
        Assert.Equal("5551999990000", shared.GetProperty("phone").GetString());

        Assert.Equal(HttpStatusCode.NoContent, (await manager.DeleteAsync(entry)).StatusCode);
        Assert.Empty((await resident.GetFromJsonAsync<JsonElement>(Directory)).EnumerateArray());
        Assert.Equal(HttpStatusCode.NoContent, (await manager.DeleteAsync($"/units/{unitId}")).StatusCode);
    }
}
