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
///     Covers signing in with an e-mail and a password.
/// </summary>
[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class PasswordSignInTests(ApiFixture api)
{
    private const string Password = "uma senha de teste";

    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private Task<HttpResponseMessage> SignIn(string? email, string? password, Guid? condoId = null) =>
        api.Anonymous().PostAsJsonAsync("/auth/password", new { email, password, condoId });

    private static Task<JsonElement> Body(HttpResponseMessage response) => response.Content.ReadFromJsonAsync<JsonElement>();

    private async Task<PasswordLock?> LockOf(string email)
    {
        await using var scope = api.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await db.Set<PasswordLock>().AsNoTracking().FirstOrDefaultAsync(l => l.Email == EmailAddress.Normalize(email));
    }

    [Fact]
    public async Task A_member_signs_in_with_the_password()
    {
        var resident = Mail("morador");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Senha", Mail("sindico"));
        await api.AddMemberAsync(condoId, resident, Role.Resident);
        await api.SetPasswordAsync(resident, Password);

        var response = await SignIn(resident, Password);

        var session = await Body(response);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Resident", session.GetProperty("role").GetString());
        Assert.Equal(condoId, session.GetProperty("condoId").GetGuid());
    }

    [Fact]
    public async Task The_e_mail_is_matched_whatever_its_case_and_spaces()
    {
        var person = Mail("ana");
        await api.RegisterCondoAsync("Edifício Caixa", person);
        await api.SetPasswordAsync(person, Password);

        var response = await SignIn($"  {person.ToUpperInvariant()}  ", Password);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Unknown_e_mail_person_without_password_and_wrong_password_get_the_same_answer()
    {
        var withoutPassword = Mail("sem-senha");
        await api.RegisterCondoAsync("Edifício Sem Senha", withoutPassword);
        var withPassword = Mail("com-senha");
        await api.RegisterCondoAsync("Edifício Com Senha", withPassword);
        await api.SetPasswordAsync(withPassword, Password);

        var unknown = await SignIn(Mail("ninguem"), Password);
        var none = await SignIn(withoutPassword, Password);
        var wrong = await SignIn(withPassword, "outra senha qualquer");

        var bodies = new List<string>();
        foreach (var response in new[] { unknown, none, wrong })
        {
            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
            var body = await Body(response);
            Assert.Equal("auth.invalid_password", body.GetProperty("error_code").GetString());
            bodies.Add(string.Join("|", body.EnumerateObject().Where(p => p.Name is not ("traceId" or "trace_id")).Select(p => $"{p.Name}={p.Value}")));
        }
        Assert.Single(bodies.Distinct());
    }

    [Fact]
    public async Task A_request_without_a_valid_e_mail_or_a_password_gets_the_same_answer_and_counts_nothing()
    {
        var person = Mail("incompleto");

        var responses = new[] { await SignIn(null, Password), await SignIn("nao-e-um-email", Password), await SignIn(person, ""), await SignIn(person, null) };

        foreach (var response in responses)
        {
            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
            Assert.Equal("auth.invalid_password", (await Body(response)).GetProperty("error_code").GetString());
        }
        Assert.Null(await LockOf(person));
    }

    [Fact]
    public async Task A_password_longer_than_the_rules_allow_gets_the_same_answer_and_is_not_counted()
    {
        var person = Mail("comprida");
        await api.SetPasswordAsync(person, Password);

        var responses = new[]
        {
            await SignIn(person, new string('a', PasswordRules.MaxLength + 1)),
            await SignIn(person, new string('a', 1024 * 1024)),
        };

        foreach (var response in responses)
        {
            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
            Assert.Equal("auth.invalid_password", (await Body(response)).GetProperty("error_code").GetString());
        }
        Assert.Null(await LockOf(person));
    }

    [Fact]
    public async Task Five_wrong_passwords_lock_even_the_right_one()
    {
        var person = Mail("trava");
        await api.RegisterCondoAsync("Edifício Trava", person);
        await api.SetPasswordAsync(person, Password);
        for (var i = 0; i < PasswordLock.MaxFailures; i++) await SignIn(person, "senha errada " + i);

        var locked = await SignIn(person, Password);

        Assert.Equal(HttpStatusCode.Unauthorized, locked.StatusCode);
        Assert.Equal("auth.invalid_password", (await Body(locked)).GetProperty("error_code").GetString());

        await using (var scope = api.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var row = await db.Set<PasswordLock>().SingleAsync(l => l.Email == EmailAddress.Normalize(person));
            db.Entry(row).Property(l => l.LockedUntil).CurrentValue = DateTimeOffset.UtcNow.AddMinutes(-1);
            await db.SaveChangesAsync();
        }

        Assert.Equal(HttpStatusCode.OK, (await SignIn(person, Password)).StatusCode);
    }

    [Fact]
    public async Task An_unknown_e_mail_is_locked_too()
    {
        var stranger = Mail("estranho");
        for (var i = 0; i < PasswordLock.MaxFailures; i++) await SignIn(stranger, "senha errada " + i);

        var row = await LockOf(stranger);

        Assert.NotNull(row);
        Assert.NotNull(row.LockedUntil);
        await using var scope = api.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        Assert.False(await db.Set<User>().AnyAsync(u => u.Email == EmailAddress.Normalize(stranger)));
    }

    private async Task AssertInvalidPassword(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal("auth.invalid_password", (await Body(response)).GetProperty("error_code").GetString());
    }

    [Fact]
    public async Task Wrong_passwords_sent_at_once_are_all_counted_and_only_up_to_the_lock()
    {
        var person = Mail("rajada");
        await api.RegisterCondoAsync("Edifício Rajada", person);
        await api.SetPasswordAsync(person, Password);
        await AssertInvalidPassword(await SignIn(person, "senha errada"));

        var responses = await Task.WhenAll(Enumerable.Range(0, 10).Select(i => SignIn(person, "senha errada " + i)));

        foreach (var response in responses) await AssertInvalidPassword(response);
        var row = await LockOf(person);
        Assert.Equal(PasswordLock.MaxFailures, row!.Failures);
        Assert.NotNull(row.LockedUntil);
        await AssertInvalidPassword(await SignIn(person, Password));
    }

    [Fact]
    public async Task The_right_password_after_four_wrong_ones_signs_in_and_clears_the_count()
    {
        var person = Mail("quase");
        await api.RegisterCondoAsync("Edifício Quase", person);
        await api.SetPasswordAsync(person, Password);
        for (var i = 0; i < PasswordLock.MaxFailures - 1; i++) await AssertInvalidPassword(await SignIn(person, "senha errada " + i));

        var response = await SignIn(person, Password);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var row = await LockOf(person);
        Assert.Equal(0, row!.Failures);
        Assert.Null(row.LockedUntil);
    }

    [Fact]
    public async Task Two_first_tries_at_once_at_a_new_e_mail_both_get_the_usual_answer()
    {
        var strangers = Enumerable.Range(0, 5).Select(_ => Mail("primeira")).ToList();

        var responses = await Task.WhenAll(strangers.SelectMany(s => new[] { SignIn(s, "senha errada 1"), SignIn(s, "senha errada 2") }));

        foreach (var response in responses) await AssertInvalidPassword(response);
        foreach (var stranger in strangers) Assert.Equal(2, (await LockOf(stranger))!.Failures);
    }

    [Fact]
    public async Task A_person_of_two_condos_chooses_and_the_choice_is_not_a_failure()
    {
        var person = Mail("duplo");
        await api.RegisterCondoAsync("Edifício Um", person);
        var (second, _) = await api.RegisterCondoAsync("Edifício Dois", Mail("sindico"));
        await api.AddMemberAsync(second, person, Role.Counselor);
        await api.SetPasswordAsync(person, Password);

        var asked = await SignIn(person, Password);
        var question = await Body(asked);
        var chosen = await SignIn(person, Password, second);

        Assert.Equal(HttpStatusCode.Conflict, asked.StatusCode);
        Assert.Equal("auth.condo_required", question.GetProperty("error_code").GetString());
        Assert.Equal(2, question.GetProperty("condos").GetArrayLength());
        Assert.Equal(HttpStatusCode.OK, chosen.StatusCode);
        Assert.Equal(second, (await Body(chosen)).GetProperty("condoId").GetGuid());
        Assert.Equal(0, (await LockOf(person))!.Failures);
    }

    [Fact]
    public async Task An_administrator_signing_in_with_a_password_gets_a_condo_session()
    {
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Admin Senha", Mail("sindico"));
        await api.AddMemberAsync(condoId, ApiFixture.AdminEmail, Role.Staff);
        await api.SetPasswordAsync(ApiFixture.AdminEmail, Password);

        var response = await SignIn(ApiFixture.AdminEmail, Password);

        var session = await Body(response);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Staff", session.GetProperty("role").GetString());
        Assert.Equal(condoId, session.GetProperty("condoId").GetGuid());
    }

    private async Task<HttpClient> GoogleSession(string email)
    {
        var response = await api.Anonymous().PostAsJsonAsync("/auth/google", new { idToken = FakeGoogle.Token(email) });
        response.EnsureSuccessStatusCode();
        var client = api.Anonymous();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", (await Body(response)).GetProperty("token").GetString());
        return client;
    }

    [Fact]
    public async Task A_person_without_password_creates_one_without_the_current()
    {
        var person = Mail("sem-senha");
        await api.RegisterCondoAsync("Edifício Criar Senha", person);
        var client = await GoogleSession(person);
        Assert.False((await client.GetFromJsonAsync<JsonElement>("/me")).GetProperty("hasPassword").GetBoolean());

        var response = await client.PutAsJsonAsync("/me/password", new { current = "qualquer coisa", password = Password });

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await SignIn(person, Password)).StatusCode);
        Assert.True((await client.GetFromJsonAsync<JsonElement>("/me")).GetProperty("hasPassword").GetBoolean());
    }

    [Fact]
    public async Task Changing_needs_the_current_password()
    {
        var person = Mail("troca");
        await api.RegisterCondoAsync("Edifício Trocar Senha", person);
        await api.SetPasswordAsync(person, Password);
        var client = await GoogleSession(person);

        var wrong = await client.PutAsJsonAsync("/me/password", new { current = "senha errada aqui", password = "outra senha nova" });
        var missing = await client.PutAsJsonAsync("/me/password", new { password = "outra senha nova" });
        var right = await client.PutAsJsonAsync("/me/password", new { current = Password, password = "outra senha nova" });

        Assert.Equal(HttpStatusCode.Conflict, wrong.StatusCode);
        Assert.Equal("me.wrong_password", (await Body(wrong)).GetProperty("error_code").GetString());
        Assert.Equal(HttpStatusCode.Conflict, missing.StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, right.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await SignIn(person, Password)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await SignIn(person, "outra senha nova")).StatusCode);
    }

    [Fact]
    public async Task The_new_password_follows_the_rules()
    {
        var person = Mail("regra");
        await api.RegisterCondoAsync("Edifício Regra Senha", person);
        var client = await GoogleSession(person);

        var response = await client.PutAsJsonAsync("/me/password", new { password = "1234567" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("identity.password_too_short", (await Body(response)).GetProperty("error_code").GetString());
        Assert.False((await client.GetFromJsonAsync<JsonElement>("/me")).GetProperty("hasPassword").GetBoolean());
    }

    [Fact]
    public async Task Five_wrong_current_passwords_lock_the_change()
    {
        var person = Mail("trava");
        await api.RegisterCondoAsync("Edifício Trava Troca", person);
        await api.SetPasswordAsync(person, Password);
        var client = await GoogleSession(person);

        for (var i = 0; i < PasswordLock.MaxFailures; i++)
            Assert.Equal(HttpStatusCode.Conflict, (await client.PutAsJsonAsync("/me/password", new { current = "senha errada " + i, password = "outra senha nova" })).StatusCode);
        var refused = await client.PutAsJsonAsync("/me/password", new { current = Password, password = "outra senha nova" });

        Assert.Equal(HttpStatusCode.Conflict, refused.StatusCode);
        Assert.Equal("me.wrong_password", (await Body(refused)).GetProperty("error_code").GetString());
        Assert.Equal(HttpStatusCode.Unauthorized, (await SignIn(person, Password)).StatusCode);
    }

    [Fact]
    public async Task A_right_current_password_starts_the_count_again()
    {
        var person = Mail("zera");
        await api.RegisterCondoAsync("Edifício Zera Troca", person);
        await api.SetPasswordAsync(person, Password);
        var client = await GoogleSession(person);
        await client.PutAsJsonAsync("/me/password", new { current = "senha errada", password = "outra senha nova" });
        Assert.Equal(1, (await LockOf(person))!.Failures);

        var right = await client.PutAsJsonAsync("/me/password", new { current = Password, password = "outra senha nova" });

        Assert.Equal(HttpStatusCode.NoContent, right.StatusCode);
        Assert.Equal(0, (await LockOf(person))!.Failures);
    }

    [Fact]
    public async Task A_session_without_a_condo_cannot_change_the_password()
    {
        var admin = await api.LoginAsync(ApiFixture.AdminEmail);

        var response = await admin.PutAsJsonAsync("/me/password", new { password = Password });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
