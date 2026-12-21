using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.JsonWebTokens;
using Sindico.Identity.Domain;
using Sindico.Persistence;

namespace Sindico.IntegrationTests;

/// <summary>
///     Covers what a password has to do with the other keys of a person: the devices remembered on signing in and the
///     e-mail the management team may correct.
/// </summary>
[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public partial class PasswordAndDeviceTests(ApiFixture api)
{
    private const string Password = "segredo123";
    private const string NewPassword = "outro-segredo";

    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private static async Task<JsonElement> Body(HttpResponseMessage response) => await response.Content.ReadFromJsonAsync<JsonElement>();

    [GeneratedRegex("access#([A-Za-z0-9_-]+)")]
    private static partial Regex LinkInEmail();

    private Task<HttpResponseMessage> SignIn(string email, string password, Guid? condoId = null) =>
        api.Anonymous().PostAsJsonAsync("/auth/password",
            new { email, password, condoId, remember = true, deviceName = "Firefox · Windows" });

    private async Task<HttpStatusCode> Renew(Guid condoId, JsonElement session) =>
        (await api.Anonymous().PostAsJsonAsync("/auth/renew",
            new { condoId, token = session.GetProperty("device").GetProperty("token").GetString() })).StatusCode;

    private HttpClient With(JsonElement session)
    {
        var client = api.Anonymous();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", session.GetProperty("token").GetString());
        return client;
    }

    private async Task<string> LinkTokenAsync(string email)
    {
        (await api.Anonymous().PostAsJsonAsync("/auth/password-link", new { email })).EnsureSuccessStatusCode();
        return LinkInEmail().Match(api.Emails.LastBodyFor(email)).Groups[1].Value;
    }

    private async Task<(Guid CondoId, string Manager, string Resident)> CondoAsync()
    {
        var (manager, resident) = (Mail("sindica"), Mail("morador"));
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Senha", manager);
        await api.AddMemberAsync(condoId, resident, Role.Resident);
        return (condoId, manager, resident);
    }

    [Theory]
    [InlineData("/auth/password")]
    [InlineData("/auth/apple")]
    [InlineData("/auth/facebook")]
    public async Task Every_way_to_sign_in_remembers_the_device_when_asked(string route)
    {
        var (condoId, _, resident) = await CondoAsync();
        await api.SetPasswordAsync(resident, Password);

        var signedIn = await api.Anonymous().PostAsJsonAsync(route, new
        {
            email = resident,
            password = Password,
            idToken = FakeApple.Token(resident),
            accessToken = FakeFacebook.Token(resident),
            remember = true,
            deviceName = "Firefox · Windows",
        });

        Assert.Equal(HttpStatusCode.OK, signedIn.StatusCode);
        Assert.Equal(HttpStatusCode.OK, await Renew(condoId, await Body(signedIn)));
    }

    [Fact]
    public async Task Changing_the_password_ends_the_devices_remembered_before_it_in_every_condo()
    {
        var (condoId, _, resident) = await CondoAsync();
        var (otherId, _) = await api.RegisterCondoAsync("Edifício Vizinho", Mail("sindica"));
        await api.AddMemberAsync(otherId, resident, Role.Resident);
        await api.SetPasswordAsync(resident, Password);
        var here = await Body(await SignIn(resident, Password, condoId));
        var there = await Body(await SignIn(resident, Password, otherId));
        Assert.Equal((HttpStatusCode.OK, HttpStatusCode.OK), (await Renew(condoId, here), await Renew(otherId, there)));

        var changed = await With(here).PutAsJsonAsync("/me/password", new { current = Password, password = NewPassword });

        Assert.Equal(HttpStatusCode.NoContent, changed.StatusCode);
        Assert.Empty((await With(here).GetFromJsonAsync<JsonElement>("/me/devices")).EnumerateArray());
        Assert.Equal((HttpStatusCode.Unauthorized, HttpStatusCode.Unauthorized), (await Renew(condoId, here), await Renew(otherId, there)));
        var again = await Body(await SignIn(resident, NewPassword, condoId));
        Assert.Equal(HttpStatusCode.OK, await Renew(condoId, again));
        Assert.Single((await With(again).GetFromJsonAsync<JsonElement>("/me/devices")).EnumerateArray());
    }

    [Fact]
    public async Task Setting_the_password_by_the_link_ends_the_devices_remembered_before_it()
    {
        var (condoId, _, resident) = await CondoAsync();
        await api.SetPasswordAsync(resident, Password);
        var before = await Body(await SignIn(resident, Password));

        var token = await LinkTokenAsync(resident);
        (await api.Anonymous().PostAsJsonAsync("/auth/access-link", new { token, password = NewPassword })).EnsureSuccessStatusCode();

        Assert.Equal(HttpStatusCode.Unauthorized, await Renew(condoId, before));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task A_corrected_e_mail_leaves_no_key_with_whoever_held_the_old_one(bool hadPassword)
    {
        var (condoId, manager, wrong) = await CondoAsync();
        if (hadPassword) await api.SetPasswordAsync(wrong, Password);
        var session = await api.LoginAsync(wrong);
        var userId = (await session.GetFromJsonAsync<JsonElement>("/me")).GetProperty("userId").GetString();
        var oldLink = await LinkTokenAsync(wrong);
        var right = Mail("moradora");

        var corrected = await (await api.LoginAsync(manager)).PutAsJsonAsync($"/members/{userId}/email", new { email = right });

        Assert.Equal(HttpStatusCode.NoContent, corrected.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await SignIn(right, Password)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized,
            (await api.Anonymous().PostAsJsonAsync("/auth/access-link", new { token = oldLink, password = NewPassword })).StatusCode);
        // The session still open proved the old e-mail, so it creates no password.
        Assert.Equal(HttpStatusCode.Conflict, (await session.PutAsJsonAsync("/me/password", new { password = NewPassword })).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await session.PutAsJsonAsync("/me/password", new { current = Password, password = NewPassword })).StatusCode);

        var token = await LinkTokenAsync(right);
        (await api.Anonymous().PostAsJsonAsync("/auth/access-link", new { token, password = NewPassword })).EnsureSuccessStatusCode();
        var signedIn = await SignIn(right, NewPassword);
        Assert.Equal(HttpStatusCode.OK, signedIn.StatusCode);
        Assert.Equal(condoId, (await Body(signedIn)).GetProperty("condoId").GetGuid());
    }

    [Fact]
    public async Task After_a_corrected_e_mail_a_new_sign_in_creates_a_password_on_my_account()
    {
        var (_, manager, wrong) = await CondoAsync();
        await api.SetPasswordAsync(wrong, Password);
        var userId = (await (await api.LoginAsync(wrong)).GetFromJsonAsync<JsonElement>("/me")).GetProperty("userId").GetString();
        var right = Mail("moradora");
        (await (await api.LoginAsync(manager)).PutAsJsonAsync($"/members/{userId}/email", new { email = right })).EnsureSuccessStatusCode();
        api.Clock.Advance(TimeSpan.FromSeconds(2));

        var session = await api.LoginAsync(right);

        Assert.False((await session.GetFromJsonAsync<JsonElement>("/me")).GetProperty("hasPassword").GetBoolean());
        Assert.Equal(HttpStatusCode.NoContent, (await session.PutAsJsonAsync("/me/password", new { password = NewPassword })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await SignIn(right, NewPassword)).StatusCode);
    }

    /// <summary>
    ///     The correction holds the person's row, takes the password away and commits while the change is under way.
    /// </summary>
    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task A_password_changed_while_the_e_mail_is_corrected_does_not_come_back(bool hadPassword)
    {
        var (_, _, resident) = await CondoAsync();
        if (hadPassword) await api.SetPasswordAsync(resident, Password);
        var session = await api.LoginAsync(resident);
        await using var scope = api.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var user = await db.Set<User>().SingleAsync(u => u.Email == resident);

        Task<HttpResponseMessage> changing;
        await using (var correction = await db.Database.BeginTransactionAsync())
        {
            await db.Database.ExecuteSqlAsync($"SELECT id FROM users WITH (UPDLOCK, HOLDLOCK) WHERE email = {resident}");
            changing = session.PutAsJsonAsync("/me/password", new { current = Password, password = NewPassword });
            await Task.Delay(TimeSpan.FromSeconds(1));
            Assert.False(changing.IsCompleted);
            var credential = await db.Set<PasswordCredential>().SingleOrDefaultAsync(c => c.UserId == user.Id);
            if (credential is null) db.Add(PasswordCredential.TakenAway(user.Id, api.Clock.GetUtcNow()));
            else credential.TakeAway(api.Clock.GetUtcNow());
            await db.SaveChangesAsync();
            await correction.CommitAsync();
        }

        var refused = await changing;
        Assert.Equal((HttpStatusCode.Conflict, "me.sign_in_again_for_password"), (refused.StatusCode, (await Body(refused)).GetProperty("error_code").GetString()));
        Assert.Equal(HttpStatusCode.Unauthorized, (await SignIn(resident, NewPassword)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await SignIn(resident, Password)).StatusCode);
    }

    [Fact]
    public async Task Switching_condos_keeps_the_time_of_the_sign_in()
    {
        var (condoId, _, resident) = await CondoAsync();
        var (otherId, _) = await api.RegisterCondoAsync("Edifício Vizinho", Mail("sindica"));
        await api.AddMemberAsync(otherId, resident, Role.Resident);
        var session = await api.LoginAsync(resident, condoId);
        var before = SignedInAt(session.DefaultRequestHeaders.Authorization!.Parameter!);
        api.Clock.Advance(TimeSpan.FromMinutes(5));

        var switched = await Body(await session.PostAsJsonAsync("/auth/switch-condo", new { condoId = otherId }));

        Assert.Equal(before, SignedInAt(switched.GetProperty("token").GetString()!));
    }

    private static long SignedInAt(string token) =>
        new JsonWebTokenHandler().ReadJsonWebToken(token).GetPayloadValue<long>("auth_time");
}
