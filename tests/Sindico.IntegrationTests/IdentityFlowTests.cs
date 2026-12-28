using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Audit.Domain;
using Sindico.Common.Audit;
using Sindico.Common.Tenancy;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.IntegrationTests;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class IdentityFlowTests(ApiFixture api)
{
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    [Fact]
    public async Task Manager_logs_in_with_the_emailed_code_and_gets_every_permission()
    {
        var email = Mail("dona");
        var (condoId, managerId) = await api.RegisterCondoAsync("Condomínio A", email);

        var client = await api.LoginAsync(email);
        var me = await client.GetFromJsonAsync<JsonElement>("/me");

        Assert.Equal(managerId.ToString(), me.GetProperty("userId").GetString());
        Assert.Equal(condoId.ToString(), me.GetProperty("condoId").GetString());
        Assert.Equal("Manager", me.GetProperty("role").GetString());
        Assert.Equal("Dono", me.GetProperty("name").GetString());
        Assert.Equal("Condomínio A", me.GetProperty("condoName").GetString());
        Assert.Contains("units:write", me.GetProperty("permissions").EnumerateArray().Select(p => p.GetString()));
        Assert.Contains("audit:read", me.GetProperty("permissions").EnumerateArray().Select(p => p.GetString()));
        Assert.Contains("conversations:read", me.GetProperty("permissions").EnumerateArray().Select(p => p.GetString()));
        Assert.Equal(email, me.GetProperty("email").GetString());
        Assert.Equal(JsonValueKind.Null, me.GetProperty("phone").ValueKind);
    }

    // A number no other test uses, so the search by phone of the conversation tests never finds this person.
    private static (string Typed, string Stored) NewPhone()
    {
        var digits = "999" + Random.Shared.NextInt64(10_000_000, 99_999_999);
        return ($"+{digits[..3]} {digits[3..7]}-{digits[7..]}", digits);
    }

    [Fact]
    public async Task A_person_changes_the_own_name_and_phone_and_the_change_is_logged()
    {
        var email = Mail("dona");
        var (condoId, managerId) = await api.RegisterCondoAsync("Condomínio A", email);
        var client = await api.LoginAsync(email);
        var (typed, stored) = NewPhone();

        var response = await client.PutAsJsonAsync("/me", new { name = "  Dona Clara  ", phone = typed, email = "outro@exemplo.test" });
        var me = await client.GetFromJsonAsync<JsonElement>("/me");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(("Dona Clara", email, stored),
            (body.GetProperty("name").GetString(), body.GetProperty("email").GetString(), body.GetProperty("phone").GetString()));
        Assert.Equal(("Dona Clara", email, stored),
            (me.GetProperty("name").GetString(), me.GetProperty("email").GetString(), me.GetProperty("phone").GetString()));

        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        var log = await scope.ServiceProvider.GetRequiredService<AppDbContext>().Set<ChangeLogEntry>()
            .Where(x => x.Action == "Modified").ToListAsync();
        var renamed = Assert.Single(log, x => x.Entity == "User");
        Assert.Equal((managerId.ToString(), managerId), (renamed.EntityId, renamed.ActorUserId));
        Assert.Contains("Dona Clara", renamed.ChangesJson);
        Assert.Contains(stored, Assert.Single(log, x => x.Entity == "Membership").ChangesJson);
    }

    [Fact]
    public async Task An_empty_phone_clears_it_and_the_phone_of_another_condo_stays()
    {
        var (emailA, emailB) = (Mail("a"), Mail("b"));
        var (condoA, managerA) = await api.RegisterCondoAsync("Condomínio A", emailA);
        var (condoB, _) = await api.RegisterCondoAsync("Condomínio B", emailB);
        await api.AddMemberAsync(condoB, emailA, Role.Resident);
        var inA = await api.LoginAsync(emailA, condoA);
        var inB = await api.LoginAsync(emailA, condoB);
        var (typed, stored) = NewPhone();

        (await inB.PutAsJsonAsync("/me", new { name = "Dona", phone = typed })).EnsureSuccessStatusCode();
        (await inA.PutAsJsonAsync("/me", new { name = "Dona", phone = NewPhone().Typed })).EnsureSuccessStatusCode();
        var cleared = await inA.PutAsJsonAsync("/me", new { name = "Dona", phone = "" });
        var withoutPhone = await inA.PutAsJsonAsync("/me", new { name = "Dona Clara" });

        Assert.Equal(JsonValueKind.Null, (await cleared.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("phone").ValueKind);
        Assert.Equal(HttpStatusCode.OK, withoutPhone.StatusCode);
        Assert.Equal(JsonValueKind.Null, (await inA.GetFromJsonAsync<JsonElement>("/me")).GetProperty("phone").ValueKind);
        var inBNow = await inB.GetFromJsonAsync<JsonElement>("/me");
        Assert.Equal((stored, "Dona Clara"), (inBNow.GetProperty("phone").GetString(), inBNow.GetProperty("name").GetString()));
        Assert.Equal(managerA.ToString(), inBNow.GetProperty("userId").GetString());
    }

    [Fact]
    public async Task A_change_of_the_own_data_is_checked_like_the_register()
    {
        var (email, neighbourEmail) = (Mail("dona"), Mail("vizinho"));
        var (condoId, _) = await api.RegisterCondoAsync("Condomínio A", email);
        await api.AddMemberAsync(condoId, neighbourEmail, Role.Resident);
        var (typed, _) = NewPhone();
        var neighbour = await api.LoginAsync(neighbourEmail);
        (await neighbour.PutAsJsonAsync("/me", new { name = "Vizinho", phone = typed })).EnsureSuccessStatusCode();
        var client = await api.LoginAsync(email);

        async Task<(HttpStatusCode, string?)> Put(object body)
        {
            var response = await client.PutAsJsonAsync("/me", body);
            var answer = await response.Content.ReadAsStringAsync();
            // Without a code the whole answer is shown, so a failure says what the API sent.
            Assert.True(response.StatusCode != HttpStatusCode.InternalServerError, string.Join(Environment.NewLine, api.Logs.Errors));
            using var json = JsonDocument.Parse(answer);
            return (response.StatusCode, json.RootElement.TryGetProperty("error_code", out var code) ? code.GetString() : answer);
        }

        Assert.Equal((HttpStatusCode.BadRequest, "identity.name_required"), await Put(new { name = "   ", phone = (string?)null }));
        Assert.Equal((HttpStatusCode.BadRequest, "identity.name_too_long"), await Put(new { name = new string('a', User.NameMaxLength + 1) }));
        Assert.Equal((HttpStatusCode.BadRequest, "members.invalid_phone"), await Put(new { name = "Dona", phone = "ramal 12" }));
        Assert.Equal((HttpStatusCode.Conflict, "members.phone_taken"), await Put(new { name = "Dona", phone = typed }));
        Assert.Equal("Dono", (await client.GetFromJsonAsync<JsonElement>("/me")).GetProperty("name").GetString());
    }

    [Fact]
    public async Task Without_session_the_own_data_does_not_change()
    {
        var response = await api.Anonymous().PutAsJsonAsync("/me", new { name = "Alguém" });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Messages_reach_people_in_Brazilian_Portuguese()
    {
        var email = Mail("idioma");
        await api.RegisterCondoAsync("Condomínio A", email);
        var client = api.Anonymous();
        client.DefaultRequestHeaders.AcceptLanguage.ParseAdd("en-US");

        var invalid = await client.PostAsJsonAsync("/auth/request-code", new { email = "not-an-email" });
        (await client.PostAsJsonAsync("/auth/request-code", new { email })).EnsureSuccessStatusCode();

        var problem = await invalid.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("identity.invalid_email", problem.GetProperty("error_code").GetString());
        Assert.Equal("Informe um e-mail válido.", problem.GetProperty("title").GetString());
        Assert.StartsWith("Seu código é ", api.Emails.LastBodyFor(email));
        Assert.Contains("10 minutos", api.Emails.LastBodyFor(email));
    }

    [Fact]
    public async Task Unknown_email_gets_the_same_answer_and_no_email()
    {
        var email = Mail("ninguem");

        var response = await api.Anonymous().PostAsJsonAsync("/auth/request-code", new { email });

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        Assert.False(api.Emails.Received(email));
    }

    [Fact]
    public async Task Wrong_code_is_refused_and_a_used_code_does_not_work_twice()
    {
        var email = Mail("dona");
        await api.RegisterCondoAsync("Condomínio A", email);
        var client = api.Anonymous();
        await client.PostAsJsonAsync("/auth/request-code", new { email });
        var code = api.Emails.LastCodeFor(email);
        var wrong = code == "000000" ? "111111" : "000000";

        var refused = await client.PostAsJsonAsync("/auth/verify-code", new { email, code = wrong });
        var accepted = await client.PostAsJsonAsync("/auth/verify-code", new { email, code });
        var reused = await client.PostAsJsonAsync("/auth/verify-code", new { email, code });

        Assert.Equal(HttpStatusCode.Unauthorized, refused.StatusCode);
        Assert.Equal("auth.invalid_code", (await refused.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString());
        Assert.Equal(HttpStatusCode.OK, accepted.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, reused.StatusCode);
    }

    [Fact]
    public async Task A_condo_sees_only_its_own_team()
    {
        var (emailA, emailB) = (Mail("a"), Mail("b"));
        await api.RegisterCondoAsync("Condomínio A", emailA);
        await api.RegisterCondoAsync("Condomínio B", emailB);

        var teamA = await (await api.LoginAsync(emailA)).GetFromJsonAsync<JsonElement>("/members");

        var member = Assert.Single(teamA.EnumerateArray());
        Assert.Equal(emailA, member.GetProperty("email").GetString());
    }

    [Fact]
    public async Task Without_session_the_team_is_closed()
    {
        var response = await api.Anonymous().GetAsync("/members");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Resident_cannot_open_the_access_log_and_the_manager_can()
    {
        var (managerEmail, residentEmail) = (Mail("dona"), Mail("morador"));
        var (condoId, _) = await api.RegisterCondoAsync("Condomínio A", managerEmail);

        await using (var scope = api.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
            var resident = new User(residentEmail, "Ju", api.Clock.GetUtcNow());
            db.Add(resident);
            db.Add(new Membership(condoId, resident.Id, Role.Resident, api.Clock.GetUtcNow()));
            await db.SaveChangesAsync();
            await scope.ServiceProvider.GetRequiredService<IAccessLog>().RecordAsync("member", Guid.NewGuid(), ["report"], default);
        }

        var asResident = await (await api.LoginAsync(residentEmail)).GetAsync("/audit/access-log");
        var asManager = await (await api.LoginAsync(managerEmail)).GetFromJsonAsync<JsonElement>("/audit/access-log");

        Assert.Equal(HttpStatusCode.Forbidden, asResident.StatusCode);
        Assert.Equal("report", Assert.Single(asManager.GetProperty("items").EnumerateArray()).GetProperty("fields").GetString());
    }

    [Fact]
    public async Task Creating_a_condo_leaves_a_change_log_in_the_database()
    {
        var (condoId, _) = await api.RegisterCondoAsync("Condomínio A", Mail("dona"));

        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        var log = await scope.ServiceProvider.GetRequiredService<AppDbContext>().Set<ChangeLogEntry>().ToListAsync();

        Assert.Equal(["Condo", "Membership"], log.Select(x => x.Entity).Order());
    }
}
