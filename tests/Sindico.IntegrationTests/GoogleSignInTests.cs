using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Identity.Domain;

namespace Sindico.IntegrationTests;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class GoogleSignInTests(ApiFixture api)
{
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private Task<HttpResponseMessage> SignIn(string idToken, Guid? condoId = null) =>
        api.Anonymous().PostAsJsonAsync("/auth/google", new { idToken, condoId });

    private static async Task<string?> Code(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString();

    [Fact]
    public async Task The_server_tells_the_sign_in_screen_which_ways_it_offers()
    {
        var options = await api.Anonymous().GetFromJsonAsync<JsonElement>("/auth/options");

        Assert.Equal(FakeGoogle.ClientId, options.GetProperty("googleClientId").GetString());
        Assert.True(options.GetProperty("emailCode").GetBoolean());
        Assert.Equal(FakeApple.ClientId, options.GetProperty("appleClientId").GetString());
    }

    [Fact]
    public async Task A_member_signs_in_with_google_and_gets_the_session_of_the_condo()
    {
        var manager = Mail("sindico");
        var (condoId, managerId) = await api.RegisterCondoAsync("Edifício Google", manager);

        var response = await SignIn(FakeGoogle.Token(manager.ToUpperInvariant()));
        var session = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal((condoId, "Manager"), (session.GetProperty("condoId").GetGuid(), session.GetProperty("role").GetString()));

        var client = api.Anonymous();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", session.GetProperty("token").GetString());
        var me = await client.GetFromJsonAsync<JsonElement>("/me");
        Assert.Equal(managerId.ToString(), me.GetProperty("userId").GetString());
    }

    [Fact]
    public async Task A_resident_gets_the_role_the_manager_gave()
    {
        var resident = Mail("morador");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Google", Mail("sindico"));
        await api.AddMemberAsync(condoId, resident, Role.Resident);

        var session = await (await SignIn(FakeGoogle.Token(resident))).Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal("Resident", session.GetProperty("role").GetString());
    }

    [Fact]
    public async Task A_google_account_that_belongs_to_no_condo_is_refused_and_creates_nobody()
    {
        var stranger = Mail("estranho");

        var first = await SignIn(FakeGoogle.Token(stranger));
        var second = await SignIn(FakeGoogle.Token(stranger));

        Assert.Equal((HttpStatusCode.Unauthorized, "auth.no_condo"), (first.StatusCode, await Code(first)));
        Assert.Equal((HttpStatusCode.Unauthorized, "auth.no_condo"), (second.StatusCode, await Code(second)));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("not-a-token")]
    [InlineData("google:not-an-email")]
    public async Task A_token_google_does_not_confirm_is_refused(string token)
    {
        var response = await SignIn(token);

        Assert.Equal((HttpStatusCode.Unauthorized, "auth.invalid_google_token"), (response.StatusCode, await Code(response)));
    }

    [Fact]
    public async Task A_missing_token_is_refused()
    {
        var response = await api.Anonymous().PostAsJsonAsync("/auth/google", new { });

        Assert.Equal((HttpStatusCode.Unauthorized, "auth.invalid_google_token"), (response.StatusCode, await Code(response)));
    }

    [Fact]
    public async Task An_account_whose_e_mail_google_did_not_confirm_is_refused_even_for_a_member()
    {
        var manager = Mail("sindico");
        await api.RegisterCondoAsync("Edifício Google", manager);

        var response = await SignIn(FakeGoogle.Unverified(manager));

        Assert.Equal((HttpStatusCode.Unauthorized, "auth.google_email_unverified"), (response.StatusCode, await Code(response)));
    }

    [Fact]
    public async Task A_person_of_two_condos_chooses_one_and_cannot_take_a_third()
    {
        var person = Mail("duplo");
        var (first, _) = await api.RegisterCondoAsync("Edifício Um", person);
        var (second, _) = await api.RegisterCondoAsync("Edifício Dois", Mail("sindico"));
        var (third, _) = await api.RegisterCondoAsync("Edifício Três", Mail("sindico"));
        await api.AddMemberAsync(second, person, Role.Counselor);

        var none = await SignIn(FakeGoogle.Token(person));
        var chosen = await (await SignIn(FakeGoogle.Token(person), second)).Content.ReadFromJsonAsync<JsonElement>();
        var other = await (await SignIn(FakeGoogle.Token(person), first)).Content.ReadFromJsonAsync<JsonElement>();
        var foreign = await SignIn(FakeGoogle.Token(person), third);

        Assert.Equal((HttpStatusCode.Conflict, "auth.condo_required"), (none.StatusCode, await Code(none)));
        Assert.Equal((second, "Counselor"), (chosen.GetProperty("condoId").GetGuid(), chosen.GetProperty("role").GetString()));
        Assert.Equal((first, "Manager"), (other.GetProperty("condoId").GetGuid(), other.GetProperty("role").GetString()));
        Assert.Equal((HttpStatusCode.Unauthorized, "auth.no_condo"), (foreign.StatusCode, await Code(foreign)));
    }

    [Fact]
    public async Task The_administrator_named_in_the_configuration_gets_the_session_above_every_condo()
    {
        var response = await SignIn(FakeGoogle.Token(ApiFixture.AdminEmail));
        var session = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Admin", session.GetProperty("role").GetString());
        Assert.Equal(JsonValueKind.Null, session.GetProperty("condoId").ValueKind);

        var client = api.Anonymous();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", session.GetProperty("token").GetString());
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/admin/condos")).StatusCode);
    }

    [Fact]
    public void A_sender_can_send_unless_it_says_otherwise()
    {
        Sindico.Common.Email.IEmailSender missing = new Sindico.Common.Infrastructure.Email.MissingEmailSender();

        Assert.False(missing.IsConfigured);
        Assert.True(((Sindico.Common.Email.IEmailSender)api.Emails).IsConfigured);
    }
}
