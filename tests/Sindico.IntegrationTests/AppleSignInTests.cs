using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;

namespace Sindico.IntegrationTests;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class AppleSignInTests(ApiFixture api)
{
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private Task<HttpResponseMessage> SignIn(string idToken, Guid? condoId = null) =>
        api.Anonymous().PostAsJsonAsync("/auth/apple", new { idToken, condoId });

    private static async Task<string?> Code(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString();

    [Fact]
    public async Task The_server_tells_the_sign_in_screen_the_apple_client_id()
    {
        var options = await api.Anonymous().GetFromJsonAsync<JsonElement>("/auth/options");

        Assert.Equal(FakeApple.ClientId, options.GetProperty("appleClientId").GetString());
    }

    [Fact]
    public async Task A_member_signs_in_with_apple_and_gets_the_session_of_the_condo()
    {
        var manager = Mail("sindico");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Apple", manager);

        var response = await SignIn(FakeApple.Token(manager.ToUpperInvariant()));
        var session = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal((condoId, "Manager"), (session.GetProperty("condoId").GetGuid(), session.GetProperty("role").GetString()));
    }

    [Fact]
    public async Task An_apple_account_that_belongs_to_no_condo_is_refused_and_creates_nobody()
    {
        var stranger = Mail("estranho");

        var first = await SignIn(FakeApple.Token(stranger));
        var second = await SignIn(FakeApple.Token(stranger));

        Assert.Equal((HttpStatusCode.Unauthorized, "auth.no_condo"), (first.StatusCode, await Code(first)));
        Assert.Equal((HttpStatusCode.Unauthorized, "auth.no_condo"), (second.StatusCode, await Code(second)));
    }


    [Fact]
    public async Task An_administrator_e_mail_never_gets_the_administrator_session_without_a_condo()
    {
        await api.RegisterCondoAsync("Edifício Apple Sem Admin", ApiFixture.AdminEmail);

        var response = await SignIn(FakeApple.Token(ApiFixture.AdminEmail));
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();

        var admin = response.StatusCode == HttpStatusCode.OK && body.GetProperty("role").GetString() == AdminOptions.RoleName;
        Assert.False(admin);
        Assert.Contains(response.StatusCode, new[] { HttpStatusCode.OK, HttpStatusCode.Conflict, HttpStatusCode.Unauthorized });
    }
    [Fact]
    public async Task The_administrator_gets_only_the_session_of_a_condo_through_apple()
    {
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Apple Admin", ApiFixture.AdminEmail);

        var session = await (await SignIn(FakeApple.Token(ApiFixture.AdminEmail), condoId)).Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal((condoId, "Manager"), (session.GetProperty("condoId").GetGuid(), session.GetProperty("role").GetString()));
    }

    [Fact]
    public async Task A_hidden_relay_e_mail_is_refused_with_advice()
    {
        var response = await SignIn(FakeApple.Token("abc123@privaterelay.appleid.com"));

        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal((HttpStatusCode.Unauthorized, "auth.apple_private_email"), (response.StatusCode, problem.GetProperty("error_code").GetString()));
        // Apple keeps the hidden e-mail for this app, so signing in again alone would be refused again.
        Assert.Equal(
            "A Apple escondeu o e-mail desta conta. Nos ajustes do seu ID Apple, pare de usar Entrar com a Apple neste app e entre de novo, ou entre de outra forma.",
            problem.GetProperty("title").GetString());
    }

    [Fact]
    public async Task An_account_whose_e_mail_apple_did_not_confirm_is_refused_even_for_a_member()
    {
        var manager = Mail("sindico");
        await api.RegisterCondoAsync("Edifício Apple", manager);

        var response = await SignIn(FakeApple.Unverified(manager));

        Assert.Equal((HttpStatusCode.Unauthorized, "auth.apple_email_unverified"), (response.StatusCode, await Code(response)));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("not-a-token")]
    [InlineData("apple:not-an-email")]
    public async Task A_token_apple_does_not_confirm_is_refused(string token)
    {
        var response = await SignIn(token);

        Assert.Equal((HttpStatusCode.Unauthorized, "auth.invalid_apple_token"), (response.StatusCode, await Code(response)));
    }

    [Fact]
    public async Task A_person_of_two_condos_must_choose_one()
    {
        var person = Mail("duplo");
        await api.RegisterCondoAsync("Edifício Um", person);
        var (second, _) = await api.RegisterCondoAsync("Edifício Dois", Mail("sindico"));
        await api.AddMemberAsync(second, person, Role.Counselor);

        var none = await SignIn(FakeApple.Token(person));
        var chosen = await (await SignIn(FakeApple.Token(person), second)).Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal((HttpStatusCode.Conflict, "auth.condo_required"), (none.StatusCode, await Code(none)));
        Assert.Equal((second, "Counselor"), (chosen.GetProperty("condoId").GetGuid(), chosen.GetProperty("role").GetString()));
    }
}
