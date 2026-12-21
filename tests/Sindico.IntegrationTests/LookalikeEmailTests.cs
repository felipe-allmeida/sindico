using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Sindico.Identity.Domain;
using Sindico.Persistence;

namespace Sindico.IntegrationTests;

/// <summary>
///     Covers e-mail addresses that look like another one, such as a full-width form of it.
/// </summary>
[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class LookalikeEmailTests(ApiFixture api)
{
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    /// <summary>
    ///     Returns the same address with its first letter in full width, which looks the same on most screens.
    /// </summary>
    private static string FullWidthFirst(string email) => (char)(email[0] - 'a' + '\uFF41') + email[1..];

    private sealed record Session(string Token, Guid? CondoId, string Role);

    /// <summary>
    ///     Returns the e-mail exactly as the database stores it, found by an address the database takes as the same.
    /// </summary>
    private async Task<string?> StoredEmailAsync(string email)
    {
        await using var scope = api.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await db.Set<User>().Where(u => u.Email == email).Select(u => u.Email).SingleOrDefaultAsync();
    }

    [Fact]
    public async Task A_lookalike_of_an_administrator_who_never_signed_in_gets_no_code_and_no_administrator_session()
    {
        var managerEmail = Mail("sindica");
        await api.RegisterCondoAsync("Edifício Parecido", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        var admin = ApiFixture.UnseenAdminEmail;
        var lookalike = FullWidthFirst(admin);
        (await manager.PostAsJsonAsync("/members", new { name = "Pessoa Parecida", email = lookalike, role = "Resident" }))
            .EnsureSuccessStatusCode();

        var asked = await api.Anonymous().PostAsJsonAsync("/auth/request-code", new { email = admin });

        Assert.Equal(HttpStatusCode.Accepted, asked.StatusCode);
        Assert.False(api.Emails.Received(lookalike));
        Assert.Single(api.Emails.SentTo(admin));
        Assert.Equal(admin, await StoredEmailAsync(admin));

        // Whoever registered the lookalike holds no code, so their attempt fails.
        var attempt = await api.Anonymous().PostAsJsonAsync("/auth/verify-code", new { email = admin, code = "000000" });
        Assert.NotEqual(HttpStatusCode.OK, attempt.StatusCode);

        // The administrator, at their own address, still signs in, and the session is theirs.
        var verified = await api.Anonymous().PostAsJsonAsync("/auth/verify-code", new { email = admin, code = api.Emails.LastCodeFor(admin) });
        Assert.Equal(HttpStatusCode.OK, verified.StatusCode);
        var session = await verified.Content.ReadFromJsonAsync<Session>();
        Assert.Equal("Admin", session!.Role);
        var client = api.Anonymous();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", session.Token);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/admin/condos")).StatusCode);
    }

    [Fact]
    public async Task A_full_width_address_added_to_the_team_is_stored_in_its_plain_form()
    {
        var managerEmail = Mail("sindica");
        await api.RegisterCondoAsync("Edifício Largo", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        var plain = Mail("morador");

        (await manager.PostAsJsonAsync("/members", new { name = "Morador Largo", email = FullWidthFirst(plain), role = "Resident" }))
            .EnsureSuccessStatusCode();

        Assert.Equal(plain, await StoredEmailAsync(plain));
    }

    [Fact]
    public async Task A_full_width_address_of_a_new_manager_is_stored_in_its_plain_form()
    {
        var plain = Mail("sindica");

        await api.RegisterCondoAsync("Edifício Estreito", FullWidthFirst(plain));

        Assert.Equal(plain, await StoredEmailAsync(plain));
    }

    [Fact]
    public async Task A_provider_e_mail_that_would_change_when_folded_is_refused()
    {
        var managerEmail = Mail("sindica");
        await api.RegisterCondoAsync("Edifício Provedor", managerEmail);

        var response = await api.Anonymous().PostAsJsonAsync("/auth/google", new { idToken = FakeGoogle.Token(FullWidthFirst(managerEmail)) });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal("auth.invalid_google_token", (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString());
    }

    /// <summary>
    ///     Rewrites the stored e-mail of a person, as rows saved before addresses were folded may hold it.
    /// </summary>
    private async Task StoreUnfoldedAsync(string email, string stored)
    {
        await using var scope = api.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        Assert.Equal(1, await db.Set<User>().Where(u => u.Email == email).ExecuteUpdateAsync(s => s.SetProperty(u => u.Email, stored)));
    }

    [Fact]
    public async Task An_old_unfolded_row_of_an_administrator_never_gets_an_administrator_session()
    {
        var managerEmail = Mail("sindica");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Antigo", managerEmail);
        var admin = ApiFixture.OldRowAdminEmail;
        await api.AddMemberAsync(condoId, admin, Role.Resident);
        var stored = FullWidthFirst(admin);
        await StoreUnfoldedAsync(admin, stored);

        (await api.Anonymous().PostAsJsonAsync("/auth/request-code", new { email = admin })).EnsureSuccessStatusCode();
        // The code goes to the address as the row stores it, never to the listed one it folds into.
        Assert.False(api.Emails.Received(admin));
        var verified = await api.Anonymous().PostAsJsonAsync("/auth/verify-code", new { email = admin, code = api.Emails.LastCodeFor(stored) });

        Assert.Equal(HttpStatusCode.OK, verified.StatusCode);
        var session = await verified.Content.ReadFromJsonAsync<Session>();
        Assert.Equal(("Resident", condoId), (session!.Role, session.CondoId));
    }

    [Fact]
    public async Task Importing_a_person_whose_old_row_is_unfolded_reuses_that_row()
    {
        var (elsewhere, _) = await api.RegisterCondoAsync("Edifício Anterior", Mail("sindica"));
        var person = Mail("morador");
        await api.AddMemberAsync(elsewhere, person, Role.Resident);
        await StoreUnfoldedAsync(person, FullWidthFirst(person));
        var managerEmail = Mail("sindica");
        await api.RegisterCondoAsync("Edifício Novo", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        var lines = new { lines = new[] { new { number = "101", name = "Morador Antigo", kind = "Owner", email = person, phone = (string?)null } } };

        var saved = await manager.PostAsJsonAsync("/units/import", lines);

        Assert.Equal(HttpStatusCode.OK, saved.StatusCode);
        Assert.Equal(FullWidthFirst(person), await StoredEmailAsync(person));
        var member = (await manager.GetFromJsonAsync<JsonElement>("/members")).EnumerateArray()
            .Single(m => m.GetProperty("name").GetString() != "Dono");
        Assert.Equal(FullWidthFirst(person), member.GetProperty("email").GetString());
    }
}
