using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Sindico.Audit.Domain;
using Sindico.Common.Tenancy;
using Sindico.Identity.Domain;
using Sindico.Persistence;

namespace Sindico.IntegrationTests;

/// <summary>
///     Covers the access link: the team of a building issues it, and the person opens it to create a password.
/// </summary>
[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class AccessLinkTests(ApiFixture api)
{
    private const string Password = "segredo123";

    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private static Task<JsonElement> Body(HttpResponseMessage response) => response.Content.ReadFromJsonAsync<JsonElement>();

    private static async Task<(HttpStatusCode, string?)> Error(HttpResponseMessage response) =>
        (response.StatusCode, (await Body(response)).GetProperty("error_code").GetString());

    private async Task<Guid> UserIdOf(string email)
    {
        await using var scope = api.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var address = EmailAddress.Normalize(email);
        return await db.Set<User>().Where(u => u.Email == address).Select(u => u.Id).SingleAsync();
    }

    private async Task<HttpResponseMessage> IssueAsync(HttpClient team, string email) =>
        await team.PostAsync($"/members/{await UserIdOf(email)}/access-link", null);

    private async Task<string> TokenAsync(HttpClient team, string email)
    {
        var response = await IssueAsync(team, email);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await Body(response)).GetProperty("token").GetString()!;
    }

    private Task<HttpResponseMessage> Read(string? token) =>
        api.Anonymous().PostAsJsonAsync("/auth/access-link/read", new { token });

    private Task<HttpResponseMessage> Use(string? token, string? password) =>
        api.Anonymous().PostAsJsonAsync("/auth/access-link", new { token, password });

    private Task<HttpResponseMessage> SignIn(string email, string password) =>
        api.Anonymous().PostAsJsonAsync("/auth/password", new { email, password });

    /// <summary>
    ///     Creates a condo with its manager and a resident, and returns the session of the manager.
    /// </summary>
    private async Task<(Guid CondoId, string Manager, string Resident, HttpClient Team)> CondoWithResidentAsync()
    {
        var (manager, resident) = (Mail("sindico"), Mail("morador"));
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Link", manager);
        await api.AddMemberAsync(condoId, resident, Role.Resident);
        return (condoId, manager, resident, await api.LoginAsync(manager));
    }

    private async Task AssertInvalidAsync(string? token)
    {
        Assert.Equal((HttpStatusCode.Unauthorized, "auth.invalid_link"), await Error(await Read(token)));
        Assert.Equal((HttpStatusCode.Unauthorized, "auth.invalid_link"), await Error(await Use(token, Password)));
    }

    [Fact]
    public async Task The_manager_gets_a_link_and_the_resident_creates_the_password_and_signs_in()
    {
        var (condoId, _, resident, team) = await CondoWithResidentAsync();

        var issued = await IssueAsync(team, resident);
        var link = await Body(issued);
        var token = link.GetProperty("token").GetString();
        var read = await Read(token);
        var used = await Use(token, Password);

        Assert.Equal(HttpStatusCode.OK, issued.StatusCode);
        Assert.True(link.GetProperty("expiresAt").GetDateTimeOffset() > DateTimeOffset.UtcNow.AddDays(6));
        Assert.Equal(HttpStatusCode.OK, read.StatusCode);
        Assert.Equal(resident, (await Body(read)).GetProperty("email").GetString());
        Assert.Equal(HttpStatusCode.OK, used.StatusCode);
        var session = await Body(used);
        Assert.Equal(("Resident", condoId), (session.GetProperty("role").GetString(), session.GetProperty("condoId").GetGuid()));
        Assert.Equal(HttpStatusCode.OK, (await SignIn(resident, Password)).StatusCode);
    }

    [Fact]
    public async Task Issuing_a_link_is_logged_without_the_token()
    {
        var (condoId, _, resident, team) = await CondoWithResidentAsync();

        var token = await TokenAsync(team, resident);

        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        var log = await scope.ServiceProvider.GetRequiredService<AppDbContext>().Set<ChangeLogEntry>().ToListAsync();
        var issued = Assert.Single(log, x => x.Entity == "AccessLink");
        Assert.DoesNotContain(token, issued.ChangesJson);
        Assert.DoesNotContain(AccessLink.HashOf(token), issued.ChangesJson);
    }

    [Fact]
    public async Task Staff_cannot_get_the_link_of_the_manager()
    {
        var (condoId, manager, resident, _) = await CondoWithResidentAsync();
        var staff = Mail("equipe");
        await api.AddMemberAsync(condoId, staff, Role.Staff);
        var team = await api.LoginAsync(staff);

        var forManager = await IssueAsync(team, manager);
        var forResident = await IssueAsync(team, resident);

        Assert.Equal((HttpStatusCode.Forbidden, "members.link_not_allowed"), await Error(forManager));
        Assert.Equal(HttpStatusCode.OK, forResident.StatusCode);
    }

    [Fact]
    public async Task Nobody_gets_their_own_link()
    {
        var (_, manager, _, team) = await CondoWithResidentAsync();

        Assert.Equal((HttpStatusCode.Forbidden, "members.link_not_allowed"), await Error(await IssueAsync(team, manager)));
    }

    [Fact]
    public async Task An_administrator_e_mail_never_gets_a_link()
    {
        var (condoId, _, _, team) = await CondoWithResidentAsync();
        await api.AddMemberAsync(condoId, ApiFixture.AdminEmail, Role.Resident);

        Assert.Equal((HttpStatusCode.Forbidden, "members.link_not_allowed"), await Error(await IssueAsync(team, ApiFixture.AdminEmail)));
    }

    [Fact]
    public async Task A_resident_gets_no_link_for_anyone()
    {
        var (_, manager, resident, _) = await CondoWithResidentAsync();
        var asResident = await api.LoginAsync(resident);

        Assert.Equal(HttpStatusCode.Forbidden, (await IssueAsync(asResident, manager)).StatusCode);
    }

    [Fact]
    public async Task A_person_who_is_not_of_this_condo_is_not_found()
    {
        var (_, _, _, team) = await CondoWithResidentAsync();
        var stranger = Mail("alheio");
        await api.RegisterCondoAsync("Edifício Alheio", stranger);

        Assert.Equal((HttpStatusCode.NotFound, "members.not_found"), await Error(await IssueAsync(team, stranger)));
        Assert.Equal(HttpStatusCode.NotFound, (await team.PostAsync($"/members/{Guid.NewGuid()}/access-link", null)).StatusCode);
    }

    [Fact]
    public async Task A_person_of_another_condo_too_gets_no_link()
    {
        var (condoId, manager, resident, team) = await CondoWithResidentAsync();
        var both = Mail("duplo");
        await api.AddMemberAsync(condoId, both, Role.Resident);
        var (other, _) = await api.RegisterCondoAsync("Edifício Outro", Mail("sindico"));
        await api.AddMemberAsync(other, both, Role.Counselor);

        var refused = await IssueAsync(team, both);
        var members = await team.GetFromJsonAsync<JsonElement>("/members");

        Assert.Equal((HttpStatusCode.Conflict, "members.link_other_condo"), await Error(refused));
        var spread = members.EnumerateArray().ToDictionary(m => m.GetProperty("email").GetString()!, m => m.GetProperty("inOtherCondos").GetBoolean());
        Assert.Equal(new Dictionary<string, bool> { [both] = true, [manager] = false, [resident] = false }, spread);
    }

    [Fact]
    public async Task An_older_link_after_a_new_one_is_invalid()
    {
        var (_, _, resident, team) = await CondoWithResidentAsync();
        var older = await TokenAsync(team, resident);
        var newer = await TokenAsync(team, resident);

        await AssertInvalidAsync(older);
        Assert.Equal(HttpStatusCode.OK, (await Read(newer)).StatusCode);
    }

    [Fact]
    public async Task A_used_link_is_invalid()
    {
        var (_, _, resident, team) = await CondoWithResidentAsync();
        var token = await TokenAsync(team, resident);
        Assert.Equal(HttpStatusCode.OK, (await Use(token, Password)).StatusCode);

        await AssertInvalidAsync(token);
    }

    [Fact]
    public async Task An_expired_link_is_invalid()
    {
        var (_, _, resident, team) = await CondoWithResidentAsync();
        var token = await TokenAsync(team, resident);
        await using (var scope = api.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var link = await db.Set<AccessLink>().SingleAsync(l => l.TokenHash == AccessLink.HashOf(token));
            db.Entry(link).Property(l => l.ExpiresAt).CurrentValue = DateTimeOffset.UtcNow.AddMinutes(-1);
            await db.SaveChangesAsync();
        }

        await AssertInvalidAsync(token);
    }

    [Theory]
    [InlineData("garbage")]
    [InlineData("")]
    [InlineData(null)]
    public async Task A_token_that_was_never_issued_is_invalid(string? token) => await AssertInvalidAsync(token);

    private async Task<AccessLink> LinkOf(string token)
    {
        await using var scope = api.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await db.Set<AccessLink>().AsNoTracking().SingleAsync(l => l.TokenHash == AccessLink.HashOf(token));
    }

    [Fact]
    public async Task A_person_who_joined_another_condo_after_the_link_cannot_use_it()
    {
        var (_, _, resident, team) = await CondoWithResidentAsync();
        var token = await TokenAsync(team, resident);
        var (other, _) = await api.RegisterCondoAsync("Edifício Segundo", Mail("sindico"));
        await api.AddMemberAsync(other, resident, Role.Manager);

        await AssertInvalidAsync(token);
        var refused = await Use(token, Password);

        Assert.False((await Body(refused)).TryGetProperty("condos", out _));
        Assert.Null((await LinkOf(token)).UsedAt);
        Assert.Equal(HttpStatusCode.Unauthorized, (await SignIn(resident, Password)).StatusCode);
    }

    [Fact]
    public async Task A_person_removed_from_the_condo_of_the_link_cannot_use_it()
    {
        var (condoId, _, resident, team) = await CondoWithResidentAsync();
        var token = await TokenAsync(team, resident);
        var (other, _) = await api.RegisterCondoAsync("Edifício Segundo", Mail("sindico"));
        await api.AddMemberAsync(other, resident, Role.Resident);
        await using (var scope = api.Services.CreateAsyncScope())
        {
            scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var userId = await UserIdOf(resident);
            db.Remove(await db.Set<Membership>().SingleAsync(m => m.UserId == userId));
            await db.SaveChangesAsync();
        }

        await AssertInvalidAsync(token);

        Assert.Null((await LinkOf(token)).UsedAt);
        Assert.Equal(HttpStatusCode.Unauthorized, (await SignIn(resident, Password)).StatusCode);
    }

    [Fact]
    public async Task A_condo_sent_with_the_link_is_ignored()
    {
        var (condoId, _, resident, team) = await CondoWithResidentAsync();
        var token = await TokenAsync(team, resident);
        var (other, _) = await api.RegisterCondoAsync("Edifício Alheio", Mail("sindico"));

        var used = await api.Anonymous().PostAsJsonAsync("/auth/access-link", new { token, password = Password, condoId = other });

        Assert.Equal(HttpStatusCode.OK, used.StatusCode);
        Assert.Equal(condoId, (await Body(used)).GetProperty("condoId").GetGuid());
    }

    [Fact]
    public async Task Using_the_link_clears_a_lock()
    {
        var (_, _, resident, team) = await CondoWithResidentAsync();
        await api.SetPasswordAsync(resident, "a senha antiga");
        for (var i = 0; i < PasswordLock.MaxFailures; i++) await SignIn(resident, "senha errada " + i);
        Assert.Equal(HttpStatusCode.Unauthorized, (await SignIn(resident, "a senha antiga")).StatusCode);

        var used = await Use(await TokenAsync(team, resident), Password);

        Assert.Equal(HttpStatusCode.OK, used.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await SignIn(resident, Password)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await SignIn(resident, "a senha antiga")).StatusCode);
    }

    [Fact]
    public async Task A_short_password_keeps_the_link()
    {
        var (_, _, resident, team) = await CondoWithResidentAsync();
        var token = await TokenAsync(team, resident);

        var refused = await Use(token, "1234567");

        Assert.Equal((HttpStatusCode.BadRequest, "identity.password_too_short"), await Error(refused));
        Assert.Equal(HttpStatusCode.OK, (await Read(token)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await Use(token, Password)).StatusCode);
    }

    [Fact]
    public async Task The_password_is_kept_exactly_as_typed()
    {
        var (_, _, resident, team) = await CondoWithResidentAsync();

        Assert.Equal(HttpStatusCode.OK, (await Use(await TokenAsync(team, resident), "  segredo  ")).StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await SignIn(resident, "  segredo  ")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await SignIn(resident, "segredo")).StatusCode);
    }
}
