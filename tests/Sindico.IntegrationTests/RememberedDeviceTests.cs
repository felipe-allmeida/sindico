using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Common.Tenancy;
using Sindico.Identity.Domain;
using Sindico.Identity.Infrastructure;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.IntegrationTests;

/// <summary>
///     Covers the devices a person chooses to remember on signing in: renewing the session without a code, the end of
///     the 30 days, ending a device and the condo a device belongs to.
/// </summary>
[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class RememberedDeviceTests(ApiFixture api)
{
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private static Task<JsonElement> Body(HttpResponseMessage response) => response.Content.ReadFromJsonAsync<JsonElement>();

    private static async Task<string?> ErrorCode(HttpResponseMessage response) => (await Body(response)).GetProperty("error_code").GetString();

    /// <summary>
    ///     Signs in by code asking to remember the device, and returns the session the server gave.
    /// </summary>
    private async Task<JsonElement> SignInRememberingAsync(string email, Guid? condoId = null, string deviceName = "Firefox · Windows")
    {
        var client = api.Anonymous();
        (await client.PostAsJsonAsync("/auth/request-code", new { email })).EnsureSuccessStatusCode();
        var response = await client.PostAsJsonAsync("/auth/verify-code",
            new { email, code = api.Emails.LastCodeFor(email), condoId, remember = true, deviceName });
        response.EnsureSuccessStatusCode();
        return await Body(response);
    }

    private Task<HttpResponseMessage> RenewAsync(Guid condoId, string? token) =>
        api.Anonymous().PostAsJsonAsync("/auth/renew", new { condoId, token });

    private HttpClient With(JsonElement session)
    {
        var client = api.Anonymous();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", session.GetProperty("token").GetString());
        return client;
    }

    /// <summary>
    ///     Writes a device the person remembered some days ago, as if they had signed in then.
    /// </summary>
    private async Task<(Guid Id, string Token)> RememberedDaysAgoAsync(Guid condoId, string email, double days)
    {
        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var userId = await db.Set<User>().Where(u => u.Email == email).Select(u => u.Id).SingleAsync();
        var (device, token) = RememberedDevice.Remember(condoId, userId, email, "Safari · iPhone", api.Clock.GetUtcNow() - TimeSpan.FromDays(days));
        db.Add(device);
        await db.SaveChangesAsync();
        return (device.Id, token);
    }

    [Fact]
    public async Task A_remembered_device_gets_a_new_session_without_a_code()
    {
        var manager = Mail("sindico");
        var (condoId, managerId) = await api.RegisterCondoAsync("Edifício Lembrado", manager);

        var signedIn = await SignInRememberingAsync(manager);
        var device = signedIn.GetProperty("device");
        var renewed = await RenewAsync(condoId, device.GetProperty("token").GetString());

        Assert.Equal(HttpStatusCode.OK, renewed.StatusCode);
        var session = await Body(renewed);
        Assert.Equal((condoId, "Manager"), (session.GetProperty("condoId").GetGuid(), session.GetProperty("role").GetString()));
        Assert.Equal(JsonValueKind.Null, session.GetProperty("device").ValueKind);
        var me = await With(session).GetFromJsonAsync<JsonElement>("/me");
        Assert.Equal(managerId.ToString(), me.GetProperty("userId").GetString());

        var listed = await With(session).GetFromJsonAsync<JsonElement>("/me/devices");
        var only = Assert.Single(listed.EnumerateArray());
        Assert.Equal((device.GetProperty("id").GetGuid(), "Firefox · Windows"), (only.GetProperty("id").GetGuid(), only.GetProperty("name").GetString()));
        Assert.Equal(only.GetProperty("createdAt").GetDateTimeOffset() + RememberedDevice.Lifetime, only.GetProperty("expiresAt").GetDateTimeOffset());
    }

    [Fact]
    public async Task A_sign_in_without_the_choice_remembers_nothing()
    {
        var manager = Mail("sindico");
        await api.RegisterCondoAsync("Edifício Esquecido", manager);

        var client = await api.LoginAsync(manager);

        Assert.Empty((await client.GetFromJsonAsync<JsonElement>("/me/devices")).EnumerateArray());
    }

    [Fact]
    public async Task A_device_remembered_29_days_ago_still_renews_and_keeps_its_end()
    {
        var manager = Mail("sindico");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Quase", manager);
        var (id, token) = await RememberedDaysAgoAsync(condoId, manager, 29);

        var renewed = await RenewAsync(condoId, token);

        Assert.Equal(HttpStatusCode.OK, renewed.StatusCode);
        var listed = Assert.Single((await With(await Body(renewed)).GetFromJsonAsync<JsonElement>("/me/devices")).EnumerateArray());
        Assert.Equal(id, listed.GetProperty("id").GetGuid());
        Assert.True(listed.GetProperty("lastUsedAt").GetDateTimeOffset() > listed.GetProperty("createdAt").GetDateTimeOffset().AddDays(28));
        Assert.Equal(listed.GetProperty("createdAt").GetDateTimeOffset().AddDays(30), listed.GetProperty("expiresAt").GetDateTimeOffset());
    }

    [Theory]
    [InlineData(30)]
    [InlineData(31)]
    public async Task A_device_remembered_30_days_ago_or_more_is_refused(double days)
    {
        var manager = Mail("sindico");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Vencido", manager);
        var (_, token) = await RememberedDaysAgoAsync(condoId, manager, days);

        var refused = await RenewAsync(condoId, token);

        Assert.Equal((HttpStatusCode.Unauthorized, "auth.device_not_remembered"), (refused.StatusCode, await ErrorCode(refused)));
    }

    [Fact]
    public async Task An_ended_device_is_refused_and_leaves_the_list()
    {
        var manager = Mail("sindico");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Encerrado", manager);
        var first = (await SignInRememberingAsync(manager, deviceName: "Chrome · Android")).GetProperty("device");
        var second = await SignInRememberingAsync(manager);

        var ended = await With(second).DeleteAsync($"/me/devices/{first.GetProperty("id").GetGuid()}");
        var refused = await RenewAsync(condoId, first.GetProperty("token").GetString());
        var kept = await RenewAsync(condoId, second.GetProperty("device").GetProperty("token").GetString());

        Assert.Equal(HttpStatusCode.NoContent, ended.StatusCode);
        Assert.Equal((HttpStatusCode.Unauthorized, "auth.device_not_remembered"), (refused.StatusCode, await ErrorCode(refused)));
        Assert.Equal(HttpStatusCode.OK, kept.StatusCode);
        var listed = Assert.Single((await With(second).GetFromJsonAsync<JsonElement>("/me/devices")).EnumerateArray());
        Assert.Equal(second.GetProperty("device").GetProperty("id").GetGuid(), listed.GetProperty("id").GetGuid());
    }

    [Fact]
    public async Task A_token_renews_only_in_the_condo_where_it_was_given()
    {
        var person = Mail("duplo");
        var (figueira, _) = await api.RegisterCondoAsync("Edifício Figueira", person);
        var (aroeira, _) = await api.RegisterCondoAsync("Edifício Aroeira", Mail("sindico"));
        var (alheio, _) = await api.RegisterCondoAsync("Edifício Alheio", Mail("sindico"));
        await api.AddMemberAsync(aroeira, person, Role.Counselor);
        var token = (await SignInRememberingAsync(person, figueira)).GetProperty("device").GetProperty("token").GetString();

        var other = await RenewAsync(aroeira, token);
        var foreign = await RenewAsync(alheio, token);
        var home = await RenewAsync(figueira, token);

        Assert.Equal((HttpStatusCode.Unauthorized, "auth.device_not_remembered"), (other.StatusCode, await ErrorCode(other)));
        Assert.Equal(HttpStatusCode.Unauthorized, foreign.StatusCode);
        var session = await Body(home);
        Assert.Equal((figueira, "Manager"), (session.GetProperty("condoId").GetGuid(), session.GetProperty("role").GetString()));
    }

    [Fact]
    public async Task A_wrong_or_missing_token_renews_nothing()
    {
        var manager = Mail("sindico");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Errado", manager);
        await SignInRememberingAsync(manager);

        var wrong = await RenewAsync(condoId, "nao-e-um-token");
        var missing = await RenewAsync(condoId, null);
        var noCondo = await api.Anonymous().PostAsJsonAsync("/auth/renew", new { token = "qualquer" });

        Assert.Equal(HttpStatusCode.Unauthorized, wrong.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, missing.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, noCondo.StatusCode);
    }

    [Fact]
    public async Task Nobody_ends_the_device_of_someone_else()
    {
        var manager = Mail("sindico");
        var neighbour = Mail("morador");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Vizinho", manager);
        await api.AddMemberAsync(condoId, neighbour, Role.Resident);
        var device = (await SignInRememberingAsync(manager)).GetProperty("device");
        var other = await api.LoginAsync(neighbour);

        var refused = await other.DeleteAsync($"/me/devices/{device.GetProperty("id").GetGuid()}");
        var unknown = await other.DeleteAsync($"/me/devices/{Guid.NewGuid()}");

        Assert.Equal((HttpStatusCode.NotFound, "me.device_not_found"), (refused.StatusCode, await ErrorCode(refused)));
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await RenewAsync(condoId, device.GetProperty("token").GetString())).StatusCode);
    }

    [Fact]
    public async Task Ending_every_device_of_a_person_stops_them_all_in_that_condo()
    {
        var resident = Mail("morador");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Saída", Mail("sindico"));
        await api.AddMemberAsync(condoId, resident, Role.Resident);
        var phone = (await SignInRememberingAsync(resident)).GetProperty("device").GetProperty("token").GetString();
        var laptop = (await SignInRememberingAsync(resident)).GetProperty("device").GetProperty("token").GetString();

        int ended;
        await using (var scope = api.Services.CreateAsyncScope())
        {
            scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var userId = await db.Set<User>().Where(u => u.Email == resident).Select(u => u.Id).SingleAsync();
            ended = await RememberedDevices.EndAllOfAsync(db, userId, api.Clock.GetUtcNow(), CancellationToken.None);
            await db.SaveChangesAsync();
        }

        Assert.Equal(2, ended);
        Assert.Equal(HttpStatusCode.Unauthorized, (await RenewAsync(condoId, phone)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await RenewAsync(condoId, laptop)).StatusCode);
    }

    [Fact]
    public async Task A_person_who_left_the_condo_or_changed_e_mail_is_not_renewed()
    {
        var leaving = Mail("saindo");
        var moving = Mail("mudando");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Mudança", Mail("sindico"));
        await api.AddMemberAsync(condoId, leaving, Role.Resident);
        await api.AddMemberAsync(condoId, moving, Role.Resident);
        var left = (await SignInRememberingAsync(leaving)).GetProperty("device").GetProperty("token").GetString();
        var moved = (await SignInRememberingAsync(moving)).GetProperty("device").GetProperty("token").GetString();

        await using (var scope = api.Services.CreateAsyncScope())
        {
            scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var leaver = await db.Set<User>().Where(u => u.Email == leaving).Select(u => u.Id).SingleAsync();
            db.Remove(await db.Set<Membership>().SingleAsync(m => m.UserId == leaver));
            await db.SaveChangesAsync();
            await db.Database.ExecuteSqlAsync($"UPDATE users SET email = {Mail("novo")} WHERE email = {moving}");
        }

        Assert.Equal(HttpStatusCode.Unauthorized, (await RenewAsync(condoId, left)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await RenewAsync(condoId, moved)).StatusCode);
    }

    [Fact]
    public async Task Taking_a_person_out_or_changing_their_e_mail_ends_their_devices_in_the_same_save()
    {
        var managerEmail = Mail("sindico");
        var (leaving, moving, staying) = (Mail("saindo"), Mail("mudando"), Mail("ficando"));
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Cadastro", managerEmail);
        foreach (var email in new[] { leaving, moving, staying }) await api.AddMemberAsync(condoId, email, Role.Resident);
        var left = (await SignInRememberingAsync(leaving)).GetProperty("device").GetProperty("id").GetGuid();
        var moved = (await SignInRememberingAsync(moving)).GetProperty("device").GetProperty("id").GetGuid();
        var stayed = (await SignInRememberingAsync(staying)).GetProperty("device");
        var manager = await api.LoginAsync(managerEmail);
        Guid IdOf(string email)
        {
            using var scope = api.Services.CreateScope();
            scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
            return scope.ServiceProvider.GetRequiredService<AppDbContext>().Set<User>()
                .Where(u => u.Email == email).Select(u => u.Id).Single();
        }

        var removed = await manager.DeleteAsync($"/members/{IdOf(leaving)}");
        var changed = await manager.PutAsJsonAsync($"/members/{IdOf(moving)}/email", new { email = Mail("nova") });

        Assert.Equal((HttpStatusCode.NoContent, HttpStatusCode.NoContent), (removed.StatusCode, changed.StatusCode));
        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        var ended = await scope.ServiceProvider.GetRequiredService<AppDbContext>().Set<RememberedDevice>()
            .Where(d => d.EndedAt != null).Select(d => d.Id).ToListAsync();
        Assert.Equal(new[] { left, moved }.Order(), ended.Order());
        Assert.Equal(HttpStatusCode.OK, (await RenewAsync(condoId, stayed.GetProperty("token").GetString())).StatusCode);
    }

    [Fact]
    public async Task The_renewed_session_has_the_role_the_person_has_now()
    {
        var resident = Mail("morador");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Promovido", Mail("sindico"));
        await api.AddMemberAsync(condoId, resident, Role.Resident);
        var token = (await SignInRememberingAsync(resident)).GetProperty("device").GetProperty("token").GetString();

        await using (var scope = api.Services.CreateAsyncScope())
        {
            scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var userId = await db.Set<User>().Where(u => u.Email == resident).Select(u => u.Id).SingleAsync();
            (await db.Set<Membership>().SingleAsync(m => m.UserId == userId)).ChangeRole(Role.Counselor);
            await db.SaveChangesAsync();
        }

        var renewed = await Body(await RenewAsync(condoId, token));

        Assert.Equal("Counselor", renewed.GetProperty("role").GetString());
    }

    [Fact]
    public async Task Google_remembers_the_device_and_the_administrator_gets_none()
    {
        var manager = Mail("sindico");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Google Lembrado", manager);

        var member = await Body(await api.Anonymous().PostAsJsonAsync("/auth/google",
            new { idToken = FakeGoogle.Token(manager), remember = true, deviceName = "Edge · Windows" }));
        var admin = await Body(await api.Anonymous().PostAsJsonAsync("/auth/google",
            new { idToken = FakeGoogle.Token(ApiFixture.AdminEmail), remember = true }));

        Assert.Equal(HttpStatusCode.OK, (await RenewAsync(condoId, member.GetProperty("device").GetProperty("token").GetString())).StatusCode);
        Assert.Equal(("Admin", JsonValueKind.Null), (admin.GetProperty("role").GetString(), admin.GetProperty("device").ValueKind));
    }
}
