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
            var resident = new User(residentEmail, "Ju", DateTimeOffset.UtcNow);
            db.Add(resident);
            db.Add(new Membership(condoId, resident.Id, Role.Resident, DateTimeOffset.UtcNow));
            await db.SaveChangesAsync();
            await scope.ServiceProvider.GetRequiredService<IAccessLog>().RecordAsync("member", Guid.NewGuid(), ["report"], default);
        }

        var asResident = await (await api.LoginAsync(residentEmail)).GetAsync("/audit/access-log");
        var asManager = await (await api.LoginAsync(managerEmail)).GetFromJsonAsync<JsonElement>("/audit/access-log");

        Assert.Equal(HttpStatusCode.Forbidden, asResident.StatusCode);
        Assert.Equal("report", Assert.Single(asManager.EnumerateArray()).GetProperty("fields").GetString());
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
