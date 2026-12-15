using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Identity.Domain;

namespace Sindico.IntegrationTests;

/// <summary>
///     Covers a person who belongs to more than one condo: choosing one on signing in and going from one to the other.
/// </summary>
[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class CondoChoiceTests(ApiFixture api)
{
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private static Task<JsonElement> Body(HttpResponseMessage response) => response.Content.ReadFromJsonAsync<JsonElement>();

    private static (Guid, string?, string?)[] Condos(JsonElement body) =>
        [.. body.GetProperty("condos").EnumerateArray().Select(c => (c.GetProperty("id").GetGuid(), c.GetProperty("name").GetString(), c.GetProperty("role").GetString()))];

    private async Task<(string Person, Guid Figueira, Guid Aroeira)> PersonOfTwoAsync()
    {
        var person = Mail("duplo");
        var (figueira, _) = await api.RegisterCondoAsync("Edifício Figueira", person);
        var (aroeira, _) = await api.RegisterCondoAsync("Edifício Aroeira", Mail("sindico"));
        await api.AddMemberAsync(aroeira, person, Role.Counselor);
        return (person, figueira, aroeira);
    }

    [Fact]
    public async Task The_code_is_kept_until_the_person_chooses_and_then_works_once()
    {
        var (person, figueira, aroeira) = await PersonOfTwoAsync();
        var client = api.Anonymous();
        await client.PostAsJsonAsync("/auth/request-code", new { email = person });
        var code = api.Emails.LastCodeFor(person);

        var asked = await client.PostAsJsonAsync("/auth/verify-code", new { email = person, code });
        var chosen = await client.PostAsJsonAsync("/auth/verify-code", new { email = person, code, condoId = aroeira });
        var again = await client.PostAsJsonAsync("/auth/verify-code", new { email = person, code, condoId = figueira });

        var question = await Body(asked);
        Assert.Equal((HttpStatusCode.Conflict, "auth.condo_required"), (asked.StatusCode, question.GetProperty("error_code").GetString()));
        Assert.Equal([(aroeira, "Edifício Aroeira", "Counselor"), (figueira, "Edifício Figueira", "Manager")], Condos(question));
        Assert.Equal(aroeira, (await Body(chosen)).GetProperty("condoId").GetGuid());
        Assert.Equal(HttpStatusCode.Unauthorized, again.StatusCode);
    }

    [Fact]
    public async Task A_wrong_code_does_not_tell_the_condos_of_the_person()
    {
        var (person, _, _) = await PersonOfTwoAsync();
        var client = api.Anonymous();
        await client.PostAsJsonAsync("/auth/request-code", new { email = person });
        var wrong = api.Emails.LastCodeFor(person) == "000000" ? "000001" : "000000";

        var refused = await client.PostAsJsonAsync("/auth/verify-code", new { email = person, code = wrong });

        Assert.Equal(HttpStatusCode.Unauthorized, refused.StatusCode);
        Assert.False((await Body(refused)).TryGetProperty("condos", out _));
    }

    [Fact]
    public async Task The_session_lists_the_condos_of_the_person_and_goes_from_one_to_the_other()
    {
        var (person, figueira, aroeira) = await PersonOfTwoAsync();
        var client = await api.LoginAsync(person, figueira);
        var expires = new JwtSecurityToken(client.DefaultRequestHeaders.Authorization!.Parameter).ValidTo;

        var listed = Condos(await client.GetFromJsonAsync<JsonElement>("/me"));
        await Task.Delay(1100); // The end of a token counts whole seconds.
        var session = await Body(await client.PostAsJsonAsync("/auth/switch-condo", new { condoId = aroeira }));

        Assert.Equal([(aroeira, "Edifício Aroeira", "Counselor"), (figueira, "Edifício Figueira", "Manager")], listed);
        Assert.Equal((aroeira, "Counselor"), (session.GetProperty("condoId").GetGuid(), session.GetProperty("role").GetString()));
        Assert.Equal(expires, session.GetProperty("expiresAt").GetDateTimeOffset().UtcDateTime);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", session.GetProperty("token").GetString());
        Assert.Equal(expires, new JwtSecurityToken(client.DefaultRequestHeaders.Authorization.Parameter).ValidTo);
        var me = await client.GetFromJsonAsync<JsonElement>("/me");
        Assert.Equal(("Edifício Aroeira", "Counselor"), (me.GetProperty("condoName").GetString(), me.GetProperty("role").GetString()));
    }

    [Fact]
    public async Task Nobody_goes_to_a_condo_they_do_not_belong_to()
    {
        var (person, figueira, _) = await PersonOfTwoAsync();
        var (other, _) = await api.RegisterCondoAsync("Edifício Alheio", Mail("sindico"));
        var client = await api.LoginAsync(person, figueira);

        var foreign = await client.PostAsJsonAsync("/auth/switch-condo", new { condoId = other });
        var unknown = await client.PostAsJsonAsync("/auth/switch-condo", new { condoId = Guid.NewGuid() });
        var stranger = await api.Anonymous().PostAsJsonAsync("/auth/switch-condo", new { condoId = figueira });

        Assert.Equal((HttpStatusCode.NotFound, "admin.condo_not_found"), (foreign.StatusCode, (await Body(foreign)).GetProperty("error_code").GetString()));
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, stranger.StatusCode);
    }
}
