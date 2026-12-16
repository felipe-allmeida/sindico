using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Audit.Domain;
using Sindico.Common.Tenancy;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.IntegrationTests;

/// <summary>
///     Correcting what entered the roster wrong: units edited or deleted, people taken out, given another role or
///     another e-mail.
/// </summary>
[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class RosterCorrectionTests(ApiFixture api)
{
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private async Task<(HttpClient Manager, Guid CondoId, Guid ManagerId)> NewCondoAsync()
    {
        var email = Mail("sindico");
        var (condoId, managerId) = await api.RegisterCondoAsync("Edifício Teste", email);
        return (await api.LoginAsync(email), condoId, managerId);
    }

    private static async Task<Guid> AddAsync(HttpClient client, string email, string role = "Resident")
    {
        var response = await client.PostAsJsonAsync("/members", new { name = "Pessoa", email, role });
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("userId").GetGuid();
    }

    private static async Task<Guid> UnitAsync(HttpClient client, string number, string? block = null)
    {
        (await client.PostAsJsonAsync("/units", new { block, numbers = new[] { number } })).EnsureSuccessStatusCode();
        return (await client.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray()
            .Single(u => u.GetProperty("number").GetString() == number && u.GetProperty("block").GetString() == (block ?? "")).GetProperty("id").GetGuid();
    }

    private static async Task<JsonElement> MemberAsync(HttpClient client, Guid userId) =>
        (await client.GetFromJsonAsync<JsonElement>("/members")).EnumerateArray().Single(m => m.GetProperty("userId").GetGuid() == userId);

    private static async Task<string?> CodeOf(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString();

    private async Task<HttpStatusCode> SignInAsync(string email)
    {
        var client = api.Anonymous();
        (await client.PostAsJsonAsync("/auth/request-code", new { email })).EnsureSuccessStatusCode();
        // An e-mail nobody uses gets no code: any code is then wrong.
        string code;
        try { code = api.Emails.LastCodeFor(email); }
        catch (KeyNotFoundException) { code = "000000"; }
        return (await client.PostAsJsonAsync("/auth/verify-code", new { email, code })).StatusCode;
    }

    private async Task<List<ChangeLogEntry>> LogAsync(Guid condoId)
    {
        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().Set<ChangeLogEntry>().ToListAsync();
    }

    [Fact]
    public async Task The_team_corrects_a_unit_and_two_units_never_get_the_same_label()
    {
        var (manager, condoId, managerId) = await NewCondoAsync();
        var wrong = await UnitAsync(manager, "1O1");
        await UnitAsync(manager, "102", "A");
        var ana = await AddAsync(manager, Mail("ana"));
        await manager.PutAsJsonAsync($"/units/{wrong}/residents/{ana}", new { kind = "Owner" });

        var edited = await manager.PutAsJsonAsync($"/units/{wrong}", new { part = "", block = " a ", number = "101" });
        var clash = await manager.PutAsJsonAsync($"/units/{wrong}", new { part = "", block = "A", number = "102" });
        var blank = await manager.PutAsJsonAsync($"/units/{wrong}", new { part = "", block = "A", number = " " });
        var missing = await manager.PutAsJsonAsync($"/units/{Guid.NewGuid()}", new { number = "9" });
        var unit = (await manager.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray().Single(u => u.GetProperty("id").GetGuid() == wrong);

        Assert.Equal(HttpStatusCode.NoContent, edited.StatusCode);
        Assert.Equal((HttpStatusCode.Conflict, "units.already_exists"), (clash.StatusCode, await CodeOf(clash)));
        Assert.Equal((HttpStatusCode.BadRequest, "units.number_required"), (blank.StatusCode, await CodeOf(blank)));
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
        Assert.Equal(("A", "101"), (unit.GetProperty("block").GetString(), unit.GetProperty("number").GetString()));
        Assert.Equal(ana, Assert.Single(unit.GetProperty("residents").EnumerateArray()).GetProperty("userId").GetGuid());
        var change = Assert.Single(await LogAsync(condoId), e => e.Entity == "Unit" && e.Action == "Modified");
        Assert.Equal((wrong.ToString(), managerId), (change.EntityId, change.ActorUserId));
        Assert.Contains("1O1", change.ChangesJson);
    }

    [Fact]
    public async Task A_unit_without_history_is_deleted_and_one_with_history_is_kept()
    {
        var (manager, condoId, _) = await NewCondoAsync();
        var empty = await UnitAsync(manager, "201");
        var used = await UnitAsync(manager, "202");
        var linked = await UnitAsync(manager, "203");
        var email = Mail("ana");
        var ana = await AddAsync(manager, email);
        await manager.PutAsJsonAsync($"/units/{used}/residents/{ana}", new { kind = "Owner" });
        await manager.PutAsJsonAsync($"/units/{linked}/residents/{ana}", new { kind = "Owner" });
        (await (await api.LoginAsync(email)).PostAsJsonAsync("/tickets", new { subject = "Vazamento", category = "Maintenance", body = "Pinga." })).EnsureSuccessStatusCode();

        var deleted = await manager.DeleteAsync($"/units/{empty}");
        var kept = await manager.DeleteAsync($"/units/{linked}");
        await manager.DeleteAsync($"/units/{linked}/residents/{ana}");
        var afterUnlinking = await manager.DeleteAsync($"/units/{linked}");
        var again = await manager.DeleteAsync($"/units/{empty}");
        var units = (await manager.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray().Select(u => u.GetProperty("id").GetGuid()).ToList();

        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        Assert.Equal((HttpStatusCode.Conflict, "units.has_history"), (kept.StatusCode, await CodeOf(kept)));
        Assert.Equal(HttpStatusCode.NoContent, afterUnlinking.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, again.StatusCode);
        Assert.Equal([used], units);
        Assert.Equal(2, (await LogAsync(condoId)).Count(e => e.Entity == "Unit" && e.Action == "Deleted"));
    }

    [Fact]
    public async Task Deleting_a_unit_also_takes_out_its_links()
    {
        var (manager, condoId, _) = await NewCondoAsync();
        var unit = await UnitAsync(manager, "301");
        var ana = await AddAsync(manager, Mail("ana"));
        await manager.PutAsJsonAsync($"/units/{unit}/residents/{ana}", new { kind = "Tenant" });

        var deleted = await manager.DeleteAsync($"/units/{unit}");

        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        Assert.Empty((await manager.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray());
        Assert.Equal("Resident", (await MemberAsync(manager, ana)).GetProperty("role").GetString());
        Assert.Contains(await LogAsync(condoId), e => e.Entity == "Occupancy" && e.Action == "Deleted");
    }

    [Fact]
    public async Task A_person_who_leaves_loses_access_and_units_and_the_requests_stay()
    {
        var (manager, condoId, managerId) = await NewCondoAsync();
        var unit = await UnitAsync(manager, "401");
        var email = Mail("ana");
        var ana = await AddAsync(manager, email);
        await manager.PutAsJsonAsync($"/units/{unit}/residents/{ana}", new { kind = "Owner" });
        (await (await api.LoginAsync(email)).PostAsJsonAsync("/tickets", new { subject = "Portão", category = "Maintenance", body = "Não abre." })).EnsureSuccessStatusCode();

        var removed = await manager.DeleteAsync($"/members/{ana}");
        var again = await manager.DeleteAsync($"/members/{ana}");
        var self = await manager.DeleteAsync($"/members/{managerId}");

        Assert.Equal(HttpStatusCode.NoContent, removed.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, again.StatusCode);
        Assert.Equal((HttpStatusCode.Conflict, "members.own_removal"), (self.StatusCode, await CodeOf(self)));
        Assert.DoesNotContain((await manager.GetFromJsonAsync<JsonElement>("/members")).EnumerateArray(), m => m.GetProperty("userId").GetGuid() == ana);
        Assert.Empty((await manager.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray().Single().GetProperty("residents").EnumerateArray());
        Assert.Single((await manager.GetFromJsonAsync<JsonElement>("/tickets")).EnumerateArray());
        Assert.Equal(HttpStatusCode.Unauthorized, await SignInAsync(email));
        var log = await LogAsync(condoId);
        Assert.Contains(log, e => e.Entity == "Membership" && e.Action == "Deleted" && e.ActorUserId == managerId);
        Assert.Contains(log, e => e.Entity == "Occupancy" && e.Action == "Deleted" && e.ActorUserId == managerId);
    }

    [Fact]
    public async Task Only_the_manager_gives_the_roles_of_the_team_and_the_condo_keeps_a_manager()
    {
        var (manager, condoId, managerId) = await NewCondoAsync();
        var staffEmail = Mail("equipe");
        await api.AddMemberAsync(condoId, staffEmail, Role.Staff);
        var staff = await api.LoginAsync(staffEmail);
        var ana = await AddAsync(manager, Mail("ana"));
        var beto = await AddAsync(manager, Mail("beto"));

        var counselor = await staff.PutAsJsonAsync($"/members/{ana}/role", new { role = "Counselor" });
        var promote = await staff.PutAsJsonAsync($"/members/{ana}/role", new { role = "Staff" });
        var demoteManager = await staff.PutAsJsonAsync($"/members/{managerId}/role", new { role = "Resident" });
        var removeManager = await staff.DeleteAsync($"/members/{managerId}");
        var unknown = await manager.PutAsJsonAsync($"/members/{ana}/role", new { role = "King" });
        var number = await manager.PutAsJsonAsync($"/members/{ana}/role", new { role = "3" });
        var own = await manager.PutAsJsonAsync($"/members/{managerId}/role", new { role = "Resident" });
        var resident = await (await api.LoginAsync((await MemberAsync(manager, beto)).GetProperty("email").GetString()!)).PutAsJsonAsync($"/members/{ana}/role", new { role = "Manager" });

        Assert.Equal(HttpStatusCode.NoContent, counselor.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, promote.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, demoteManager.StatusCode);
        Assert.Equal((HttpStatusCode.Forbidden, "members.manager_only"), (removeManager.StatusCode, await CodeOf(removeManager)));
        Assert.Equal(HttpStatusCode.BadRequest, unknown.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, number.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, own.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, resident.StatusCode);
        Assert.Equal("Counselor", (await MemberAsync(manager, ana)).GetProperty("role").GetString());

        // The manager hands over the role; the old session still says manager, but the condo keeps one.
        var handOver = await manager.PutAsJsonAsync($"/members/{beto}/role", new { role = "Manager" });
        var newManager = await api.LoginAsync((await MemberAsync(manager, beto)).GetProperty("email").GetString()!);
        var stepDown = await newManager.PutAsJsonAsync($"/members/{managerId}/role", new { role = "Counselor" });
        var leaveEmpty = await manager.PutAsJsonAsync($"/members/{beto}/role", new { role = "Resident" });
        var removeLast = await manager.DeleteAsync($"/members/{beto}");

        Assert.Equal(HttpStatusCode.NoContent, handOver.StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, stepDown.StatusCode);
        Assert.Equal((HttpStatusCode.Conflict, "members.last_manager"), (leaveEmpty.StatusCode, await CodeOf(leaveEmpty)));
        Assert.Equal((HttpStatusCode.Conflict, "members.last_manager"), (removeLast.StatusCode, await CodeOf(removeLast)));
        Assert.Equal("Manager", (await MemberAsync(newManager, beto)).GetProperty("role").GetString());
        Assert.Equal(3, (await LogAsync(condoId)).Count(e => e.Entity == "Membership" && e.Action == "Modified"));
    }

    [Fact]
    public async Task A_new_e_mail_moves_the_sign_in_and_one_in_use_is_refused()
    {
        var (manager, condoId, managerId) = await NewCondoAsync();
        var (oldEmail, newEmail) = (Mail("ana"), Mail("ana-nova"));
        var ana = await AddAsync(manager, oldEmail);
        var taken = Mail("bia");
        await AddAsync(manager, taken);

        var inUse = await manager.PutAsJsonAsync($"/members/{ana}/email", new { email = taken.ToUpperInvariant() });
        var invalid = await manager.PutAsJsonAsync($"/members/{ana}/email", new { email = "ana" });
        var own = await manager.PutAsJsonAsync($"/members/{managerId}/email", new { email = Mail("eu") });
        var changed = await manager.PutAsJsonAsync($"/members/{ana}/email", new { email = " " + newEmail.ToUpperInvariant() + " " });

        Assert.Equal((HttpStatusCode.Conflict, "members.email_taken"), (inUse.StatusCode, await CodeOf(inUse)));
        Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, own.StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, changed.StatusCode);
        Assert.Equal(newEmail, (await MemberAsync(manager, ana)).GetProperty("email").GetString());
        Assert.Equal(HttpStatusCode.Unauthorized, await SignInAsync(oldEmail));
        Assert.Equal(HttpStatusCode.OK, await SignInAsync(newEmail));
        var change = Assert.Single(await LogAsync(condoId), e => e.Entity == "User" && e.Action == "Modified" && e.EntityId == ana.ToString());
        Assert.Contains(oldEmail, change.ChangesJson);
    }

    [Fact]
    public async Task The_e_mail_of_a_person_who_is_also_in_another_condo_cannot_be_changed()
    {
        var (managerA, _, _) = await NewCondoAsync();
        var (managerB, _, _) = await NewCondoAsync();
        var email = Mail("dupla");
        var inA = await AddAsync(managerA, email);
        var inB = await AddAsync(managerB, email, "Manager");

        var refused = await managerA.PutAsJsonAsync($"/members/{inA}/email", new { email = Mail("tomada") });

        Assert.Equal(inA, inB);
        var problem = await refused.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal((HttpStatusCode.Conflict, "members.email_shared"), (refused.StatusCode, problem.GetProperty("error_code").GetString()));
        Assert.DoesNotContain("Edifício", problem.ToString());
        Assert.Equal(email, (await MemberAsync(managerA, inA)).GetProperty("email").GetString());
        Assert.Equal(email, (await MemberAsync(managerB, inB)).GetProperty("email").GetString());
    }

    [Fact]
    public async Task Nothing_of_another_condo_can_be_corrected()
    {
        var (managerA, condoA, _) = await NewCondoAsync();
        var (managerB, _, _) = await NewCondoAsync();
        var unitA = await UnitAsync(managerA, "11");
        var emailA = Mail("ana");
        var personA = await AddAsync(managerA, emailA);
        await managerA.PutAsJsonAsync($"/units/{unitA}/residents/{personA}", new { kind = "Owner" });

        var edit = await managerB.PutAsJsonAsync($"/units/{unitA}", new { number = "12" });
        var delete = await managerB.DeleteAsync($"/units/{unitA}");
        var remove = await managerB.DeleteAsync($"/members/{personA}");
        var role = await managerB.PutAsJsonAsync($"/members/{personA}/role", new { role = "Staff" });
        var email = await managerB.PutAsJsonAsync($"/members/{personA}/email", new { email = Mail("tomada") });

        Assert.All([edit, delete, remove, role, email], r => Assert.Equal(HttpStatusCode.NotFound, r.StatusCode));
        var unit = Assert.Single((await managerA.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray());
        Assert.Equal("11", unit.GetProperty("number").GetString());
        Assert.Single(unit.GetProperty("residents").EnumerateArray());
        var person = await MemberAsync(managerA, personA);
        Assert.Equal(("Resident", emailA), (person.GetProperty("role").GetString(), person.GetProperty("email").GetString()));
        Assert.DoesNotContain(await LogAsync(condoA), e => e.Action is "Modified" or "Deleted");
    }
}
