using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Sindico.Common.Security;
using Sindico.Conversation.Endpoints.Webhooks;
using Sindico.Identity.Endpoints.Auth;

namespace Sindico.IntegrationTests;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class AttemptLimitTests(ApiFixture api)
{
    private const string TooManyAttempts = "Muitas tentativas. Espere alguns minutos e tente de novo.";

    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private Task<HttpResponseMessage> AskCode(string email, string? address = null) =>
        (address is null ? api.Anonymous() : api.Anonymous(address)).PostAsJsonAsync("/auth/request-code", new { email });

    private static async Task AssertTooManyAttempts(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal((SecurityErrors.TooManyAttempts.Code, TooManyAttempts),
            (problem.GetProperty("error_code").GetString(), problem.GetProperty("title").GetString()));
        Assert.True(response.Headers.RetryAfter?.Delta > TimeSpan.Zero);
    }

    [Fact]
    public async Task Codes_for_one_email_stop_at_the_limit_and_the_refused_request_sends_no_email()
    {
        var email = Mail("dona");
        await api.RegisterCondoAsync("Edifício Freio", email);

        for (var i = 0; i < RequestCode.PerEmail.Attempts; i++)
            Assert.Equal(HttpStatusCode.Accepted, (await AskCode(email)).StatusCode);
        var refused = await AskCode(email);

        await AssertTooManyAttempts(refused);
        Assert.Equal(RequestCode.PerEmail.Attempts, api.Emails.CountFor(email));
    }

    [Fact]
    public async Task The_limit_of_an_email_ends_with_its_window_on_the_server_clock()
    {
        var email = Mail("dona");
        await api.RegisterCondoAsync("Edifício Janela", email);
        for (var i = 0; i < RequestCode.PerEmail.Attempts; i++) await AskCode(email);
        Assert.Equal(HttpStatusCode.TooManyRequests, (await AskCode(email)).StatusCode);

        api.Clock.Advance(RequestCode.PerEmail.Window);
        var again = await AskCode(email);

        Assert.Equal(HttpStatusCode.Accepted, again.StatusCode);
        Assert.Equal(RequestCode.PerEmail.Attempts + 1, api.Emails.CountFor(email));
    }

    [Fact]
    public async Task An_email_without_an_account_answers_exactly_as_one_with_an_account()
    {
        var known = Mail("dona");
        await api.RegisterCondoAsync("Edifício Sigilo", known);
        var unknown = Mail("ninguem");

        var forKnown = new List<HttpStatusCode>();
        var forUnknown = new List<HttpStatusCode>();
        for (var i = 0; i <= RequestCode.PerEmail.Attempts; i++)
        {
            forKnown.Add((await AskCode(known)).StatusCode);
            forUnknown.Add((await AskCode(unknown)).StatusCode);
        }

        Assert.Equal(forKnown, forUnknown);
        Assert.Equal(HttpStatusCode.TooManyRequests, forUnknown[^1]);
        Assert.Equal(0, api.Emails.CountFor(unknown));
    }

    [Fact]
    public async Task Codes_from_one_address_stop_at_the_limit_whatever_the_email()
    {
        var address = ClientAddressFromHeader.NewAddress();
        for (var i = 0; i < RequestCode.PerAddress.Attempts; i++)
            Assert.Equal(HttpStatusCode.Accepted, (await AskCode(Mail("varios"), address)).StatusCode);

        var email = Mail("dona");
        await api.RegisterCondoAsync("Edifício Endereço", email);
        var refused = await AskCode(email, address);

        await AssertTooManyAttempts(refused);
        Assert.Equal(0, api.Emails.CountFor(email));
        Assert.Equal(HttpStatusCode.Accepted, (await AskCode(email)).StatusCode);
    }

    [Fact]
    public async Task Codes_typed_from_one_address_stop_at_the_limit_and_another_address_still_signs_in()
    {
        var email = Mail("dona");
        await api.RegisterCondoAsync("Edifício Tentativas", email);
        var client = api.Anonymous(ClientAddressFromHeader.NewAddress());

        for (var i = 0; i < VerifyCode.PerAddress.Attempts; i++)
        {
            var wrong = await client.PostAsJsonAsync("/auth/verify-code", new { email = Mail("outra"), code = "000000" });
            Assert.Equal(HttpStatusCode.Unauthorized, wrong.StatusCode);
        }

        await AssertTooManyAttempts(await client.PostAsJsonAsync("/auth/verify-code", new { email, code = "000000" }));
        var other = await api.LoginAsync(email);
        Assert.Equal(HttpStatusCode.OK, (await other.GetAsync("/me")).StatusCode);
    }

    [Fact]
    public async Task Google_sign_ins_from_one_address_stop_at_the_limit()
    {
        var client = api.Anonymous(ClientAddressFromHeader.NewAddress());

        for (var i = 0; i < GoogleSignIn.PerAddress.Attempts; i++)
            Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync("/auth/google", new { idToken = "falso" })).StatusCode);

        await AssertTooManyAttempts(await client.PostAsJsonAsync("/auth/google", new { idToken = "falso" }));
    }

    public static TheoryData<string, int, HttpStatusCode> PasswordAndProviderRoutes() => new()
    {
        { "/auth/password", PasswordSignIn.PerAddress.Attempts, HttpStatusCode.Unauthorized },
        { "/auth/apple", AppleSignIn.PerAddress.Attempts, HttpStatusCode.Unauthorized },
        { "/auth/facebook", FacebookSignIn.PerAddress.Attempts, HttpStatusCode.Unauthorized },
        { "/auth/password-link", RequestPasswordLink.PerAddress.Attempts, HttpStatusCode.Accepted },
        { "/auth/access-link", UseAccessLink.PerAddress.Attempts, HttpStatusCode.Unauthorized },
        { "/auth/access-link/read", ReadAccessLink.PerAddress.Attempts, HttpStatusCode.Unauthorized },
    };

    [Theory]
    [MemberData(nameof(PasswordAndProviderRoutes))]
    public async Task Sign_ins_by_password_link_and_provider_from_one_address_stop_at_the_limit(string route, int attempts, HttpStatusCode admitted)
    {
        var address = ClientAddressFromHeader.NewAddress();
        // Another e-mail on each try, so only the address is what repeats.
        Task<HttpResponseMessage> Try(string from) => api.Anonymous(from).PostAsJsonAsync(route,
            new { email = Mail("varios"), password = "segredo123", idToken = "falso", accessToken = "falso", token = "falso" });

        for (var i = 0; i < attempts; i++) Assert.Equal(admitted, (await Try(address)).StatusCode);

        await AssertTooManyAttempts(await Try(address));
        Assert.Equal(admitted, (await Try(ClientAddressFromHeader.NewAddress())).StatusCode);
    }

    [Fact]
    public async Task Renewals_from_one_address_stop_at_the_limit_and_the_device_still_renews_from_another()
    {
        var email = Mail("dona");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Renovação", email);
        var signIn = api.Anonymous();
        (await signIn.PostAsJsonAsync("/auth/request-code", new { email })).EnsureSuccessStatusCode();
        var signedIn = await signIn.PostAsJsonAsync("/auth/verify-code",
            new { email, code = api.Emails.LastCodeFor(email), remember = true, deviceName = "Firefox · Windows" });
        var token = (await signedIn.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("device").GetProperty("token").GetString();
        var client = api.Anonymous(ClientAddressFromHeader.NewAddress());

        for (var i = 0; i < RenewSession.PerAddress.Attempts; i++)
            Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync("/auth/renew", new { condoId, token = "falso" })).StatusCode);

        await AssertTooManyAttempts(await client.PostAsJsonAsync("/auth/renew", new { condoId, token }));
        var elsewhere = await api.Anonymous().PostAsJsonAsync("/auth/renew", new { condoId, token });
        Assert.Equal(HttpStatusCode.OK, elsewhere.StatusCode);
    }

    [Fact]
    public async Task Calls_to_the_meta_webhook_from_one_address_stop_at_the_limit()
    {
        var client = api.Anonymous(ClientAddressFromHeader.NewAddress());
        Task<HttpResponseMessage> Unsigned() => client.PostAsync("/webhooks/meta", new StringContent("{}", Encoding.UTF8, "application/json"));

        for (var i = 0; i < ReceiveMetaWebhook.PerAddress.Attempts; i++)
            Assert.Equal(HttpStatusCode.Unauthorized, (await Unsigned()).StatusCode);

        await AssertTooManyAttempts(await Unsigned());
    }
}
