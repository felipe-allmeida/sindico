using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;

namespace Sindico.IntegrationTests;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class FacebookSignInTests(ApiFixture api)
{
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private Task<HttpResponseMessage> SignIn(string accessToken, Guid? condoId = null) =>
        api.Anonymous().PostAsJsonAsync("/auth/facebook", new { accessToken, condoId });

    private static async Task<string?> Code(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString();

    [Fact]
    public async Task The_server_tells_the_sign_in_screen_the_facebook_app_id()
    {
        var options = await api.Anonymous().GetFromJsonAsync<JsonElement>("/auth/options");

        Assert.Equal(FakeFacebook.AppId, options.GetProperty("facebookAppId").GetString());
    }

    [Fact]
    public async Task A_member_signs_in_with_facebook_and_gets_the_session_of_the_condo()
    {
        var manager = Mail("sindico");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Facebook", manager);

        var response = await SignIn(FakeFacebook.Token(manager.ToUpperInvariant()));
        var session = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal((condoId, "Manager"), (session.GetProperty("condoId").GetGuid(), session.GetProperty("role").GetString()));
    }

    [Fact]
    public async Task A_facebook_account_that_belongs_to_no_condo_is_refused_and_creates_nobody()
    {
        var stranger = Mail("estranho");

        var first = await SignIn(FakeFacebook.Token(stranger));
        var second = await SignIn(FakeFacebook.Token(stranger));

        Assert.Equal((HttpStatusCode.Unauthorized, "auth.no_condo"), (first.StatusCode, await Code(first)));
        Assert.Equal((HttpStatusCode.Unauthorized, "auth.no_condo"), (second.StatusCode, await Code(second)));
    }


    [Fact]
    public async Task An_administrator_e_mail_never_gets_the_administrator_session_without_a_condo()
    {
        await api.RegisterCondoAsync("Edifício Facebook Sem Admin", ApiFixture.AdminEmail);

        var response = await SignIn(FakeFacebook.Token(ApiFixture.AdminEmail));
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();

        var admin = response.StatusCode == HttpStatusCode.OK && body.GetProperty("role").GetString() == AdminOptions.RoleName;
        Assert.False(admin);
        Assert.Contains(response.StatusCode, new[] { HttpStatusCode.OK, HttpStatusCode.Conflict, HttpStatusCode.Unauthorized });
    }
    [Fact]
    public async Task The_administrator_gets_only_the_session_of_a_condo_through_facebook()
    {
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Facebook Admin", ApiFixture.AdminEmail);

        var session = await (await SignIn(FakeFacebook.Token(ApiFixture.AdminEmail), condoId)).Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal((condoId, "Manager"), (session.GetProperty("condoId").GetGuid(), session.GetProperty("role").GetString()));
    }

    [Fact]
    public async Task An_account_without_an_e_mail_is_refused_with_advice()
    {
        var response = await SignIn(FakeFacebook.NoEmail);

        Assert.Equal((HttpStatusCode.Unauthorized, "auth.facebook_no_email"), (response.StatusCode, await Code(response)));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("not-a-token")]
    [InlineData(FakeFacebook.OtherApp)]
    [InlineData("facebook:not-an-email")]
    public async Task A_token_facebook_does_not_confirm_for_this_app_is_refused(string token)
    {
        var response = await SignIn(token);

        Assert.Equal((HttpStatusCode.Unauthorized, "auth.invalid_facebook_token"), (response.StatusCode, await Code(response)));
    }

    [Fact]
    public async Task A_person_of_two_condos_must_choose_one()
    {
        var person = Mail("duplo");
        await api.RegisterCondoAsync("Edifício Um", person);
        var (second, _) = await api.RegisterCondoAsync("Edifício Dois", Mail("sindico"));
        await api.AddMemberAsync(second, person, Role.Counselor);

        var none = await SignIn(FakeFacebook.Token(person));
        var chosen = await (await SignIn(FakeFacebook.Token(person), second)).Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal((HttpStatusCode.Conflict, "auth.condo_required"), (none.StatusCode, await Code(none)));
        Assert.Equal((second, "Counselor"), (chosen.GetProperty("condoId").GetGuid(), chosen.GetProperty("role").GetString()));
    }
}
