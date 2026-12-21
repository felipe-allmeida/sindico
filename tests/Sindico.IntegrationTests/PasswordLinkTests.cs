using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Sindico.Common.Email;
using Sindico.Common.Site;
using Sindico.Common.Tenancy;
using Sindico.Identity.Domain;
using Sindico.Persistence;

namespace Sindico.IntegrationTests;

/// <summary>
///     Covers the link to create or change the password: the person asks for it with their e-mail, receives it there
///     and opens it to set the password and sign in.
/// </summary>
[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public partial class PasswordLinkTests(ApiFixture api)
{
    private const string Password = "segredo123";

    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private static Task<JsonElement> Body(HttpResponseMessage response) => response.Content.ReadFromJsonAsync<JsonElement>();

    private static async Task<(HttpStatusCode, string?)> Error(HttpResponseMessage response) =>
        (response.StatusCode, (await Body(response)).GetProperty("error_code").GetString());

    private Task<HttpResponseMessage> Ask(string email) =>
        api.Anonymous().PostAsJsonAsync("/auth/password-link", new { email });

    /// <summary>
    ///     Checks the answer every accepted request gets, whoever the e-mail belongs to.
    /// </summary>
    private static async Task AssertAcceptedAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        Assert.Equal("{}", await response.Content.ReadAsStringAsync());
    }

    private Task<HttpResponseMessage> Read(string? token) =>
        api.Anonymous().PostAsJsonAsync("/auth/access-link/read", new { token });

    private Task<HttpResponseMessage> Use(string? token, string? password, Guid? condoId = null) =>
        api.Anonymous().PostAsJsonAsync("/auth/access-link", new { token, password, condoId });

    private Task<HttpResponseMessage> SignIn(string email, string password, Guid? condoId = null) =>
        api.Anonymous().PostAsJsonAsync("/auth/password", new { email, password, condoId });

    [GeneratedRegex(@"https://sindico\.test/app/access#([A-Za-z0-9_-]+)")]
    private static partial Regex LinkInEmail();

    /// <summary>
    ///     Returns the token of the last link e-mailed to a person.
    /// </summary>
    private string LastTokenFor(string email) => LinkInEmail().Match(api.Emails.LastBodyFor(email)).Groups[1].Value;

    /// <summary>
    ///     Asks for a link for a person and returns its token.
    /// </summary>
    private async Task<string> TokenAsync(string email)
    {
        Assert.Equal(HttpStatusCode.Accepted, (await Ask(email)).StatusCode);
        return LastTokenFor(email);
    }

    /// <summary>
    ///     Creates a condo with its manager and a resident.
    /// </summary>
    private async Task<(Guid CondoId, string Resident)> CondoWithResidentAsync()
    {
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Link", Mail("sindico"));
        var resident = Mail("morador");
        await api.AddMemberAsync(condoId, resident, Role.Resident);
        return (condoId, resident);
    }

    private async Task AssertInvalidAsync(string? token)
    {
        Assert.Equal((HttpStatusCode.Unauthorized, "auth.invalid_link"), await Error(await Read(token)));
        Assert.Equal((HttpStatusCode.Unauthorized, "auth.invalid_link"), await Error(await Use(token, Password)));
    }

    private async Task<Guid> UserIdOf(string email)
    {
        await using var scope = api.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await db.Set<User>().Where(u => u.Email == email).Select(u => u.Id).SingleAsync();
    }

    private async Task<AccessLink> LinkOf(string token)
    {
        await using var scope = api.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await db.Set<AccessLink>().AsNoTracking().SingleAsync(l => l.TokenHash == AccessLink.HashOf(token));
    }

    private async Task<List<AccessLink>> LinksOf(string email)
    {
        var userId = await UserIdOf(email);
        await using var scope = api.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await db.Set<AccessLink>().AsNoTracking().Where(l => l.UserId == userId).ToListAsync();
    }

    /// <summary>
    ///     Moves every link of a person back in time, as if it had been issued that long ago.
    /// </summary>
    private async Task AgeLinksAsync(string email, TimeSpan age)
    {
        var userId = await UserIdOf(email);
        await using var scope = api.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        foreach (var link in await db.Set<AccessLink>().Where(l => l.UserId == userId).ToListAsync())
        {
            db.Entry(link).Property(l => l.CreatedAt).CurrentValue = link.CreatedAt - age;
            db.Entry(link).Property(l => l.ExpiresAt).CurrentValue = link.ExpiresAt - age;
        }
        await db.SaveChangesAsync();
    }

    [Fact]
    public async Task A_member_gets_one_e_mail_with_a_link_that_reads_their_e_mail()
    {
        var (_, resident) = await CondoWithResidentAsync();

        var asked = await Ask(resident.ToUpperInvariant());

        await AssertAcceptedAsync(asked);
        var sent = Assert.Single(api.Emails.SentTo(resident));
        Assert.Equal("Crie ou troque a sua senha", sent.Subject);
        Assert.Contains("60 minutos", sent.Body);
        var token = LastTokenFor(resident);
        Assert.Equal(43, token.Length);
        var read = await Read(token);
        Assert.Equal(HttpStatusCode.OK, read.StatusCode);
        Assert.Equal(resident, (await Body(read)).GetProperty("email").GetString());
        Assert.True((await LinkOf(token)).ExpiresAt < api.Clock.GetUtcNow().AddMinutes(61));
    }

    [Fact]
    public async Task An_unknown_e_mail_gets_the_same_answer_and_no_e_mail()
    {
        var stranger = Mail("ninguem");

        var asked = await Ask(stranger);

        await AssertAcceptedAsync(asked);
        Assert.False(api.Emails.Received(stranger));
    }

    [Fact]
    public async Task A_person_of_no_condo_gets_no_e_mail()
    {
        var loose = Mail("solto");
        await api.SetPasswordAsync(loose, "uma senha qualquer");

        var asked = await Ask(loose);

        await AssertAcceptedAsync(asked);
        Assert.False(api.Emails.Received(loose));
    }

    [Fact]
    public async Task An_administrator_e_mail_gets_no_e_mail_even_as_a_member()
    {
        var (condoId, _) = await CondoWithResidentAsync();
        await api.AddMemberAsync(condoId, ApiFixture.AdminEmail, Role.Resident);
        var before = api.Emails.SentTo(ApiFixture.AdminEmail).Count;

        var asked = await Ask(ApiFixture.AdminEmail);

        await AssertAcceptedAsync(asked);
        Assert.Equal(before, api.Emails.SentTo(ApiFixture.AdminEmail).Count);
    }

    [Fact]
    public async Task A_malformed_e_mail_is_refused()
    {
        Assert.Equal((HttpStatusCode.BadRequest, "identity.invalid_email"), await Error(await Ask("not-an-email")));
    }

    [Fact]
    public async Task A_server_without_e_mail_refuses_the_request()
    {
        var (_, resident) = await CondoWithResidentAsync();
        api.Emails.IsConfigured = false;
        try
        {
            Assert.Equal((HttpStatusCode.NotFound, "auth.email_unavailable"), await Error(await Ask(resident)));
        }
        finally
        {
            api.Emails.IsConfigured = true;
        }

        Assert.False(api.Emails.Received(resident));
    }

    [Theory]
    [InlineData("")]
    [InlineData("sindico.test/app")]
    [InlineData("/app/")]
    [InlineData("ftp://sindico.test/app/")]
    public async Task A_server_without_the_address_of_the_site_refuses_the_request_for_anyone(string baseUrl)
    {
        var (_, resident) = await CondoWithResidentAsync();
        var site = api.Services.GetRequiredService<IOptions<SiteOptions>>().Value;
        var configured = site.BaseUrl;
        site.BaseUrl = baseUrl;
        try
        {
            Assert.Equal((HttpStatusCode.NotFound, "auth.email_unavailable"), await Error(await Ask(resident)));
            Assert.Equal((HttpStatusCode.NotFound, "auth.email_unavailable"), await Error(await Ask(Mail("ninguem"))));
        }
        finally
        {
            site.BaseUrl = configured;
        }

        Assert.False(api.Emails.Received(resident));
        Assert.Equal(HttpStatusCode.Accepted, (await Ask(resident)).StatusCode);
        Assert.Single(api.Emails.SentTo(resident));
    }

    private async Task<JsonElement> OptionsAsync() => await api.Anonymous().GetFromJsonAsync<JsonElement>("/auth/options");

    [Fact]
    public async Task The_options_offer_the_link_when_e_mail_and_the_address_of_the_site_are_set()
    {
        Assert.True((await OptionsAsync()).GetProperty("passwordLink").GetBoolean());
    }

    [Theory]
    [InlineData("")]
    [InlineData("/app/")]
    [InlineData("ftp://sindico.test/app/")]
    public async Task The_options_do_not_offer_the_link_without_the_address_of_the_site(string baseUrl)
    {
        var site = api.Services.GetRequiredService<IOptions<SiteOptions>>().Value;
        var configured = site.BaseUrl;
        site.BaseUrl = baseUrl;
        try
        {
            var options = await OptionsAsync();
            Assert.False(options.GetProperty("passwordLink").GetBoolean());
            Assert.True(options.GetProperty("emailCode").GetBoolean());
        }
        finally
        {
            site.BaseUrl = configured;
        }
    }

    [Fact]
    public async Task The_options_do_not_offer_the_link_without_e_mail()
    {
        api.Emails.IsConfigured = false;
        try
        {
            Assert.False((await OptionsAsync()).GetProperty("passwordLink").GetBoolean());
        }
        finally
        {
            api.Emails.IsConfigured = true;
        }
    }

    public static TheoryData<string> SendFailures() => ["refused", "timeout", "unreachable"];

    private static Exception FailureOf(string kind) => kind switch
    {
        "refused" => new EmailNotSentException(403),
        "timeout" => new TaskCanceledException("The provider did not answer in time."),
        _ => new HttpRequestException("The provider could not be reached."),
    };

    [Theory]
    [MemberData(nameof(SendFailures))]
    public async Task A_failed_send_answers_the_same_and_changes_nothing(string kind)
    {
        var (_, resident) = await CondoWithResidentAsync();
        var older = await TokenAsync(resident);
        api.Emails.Failure = FailureOf(kind);
        HttpResponseMessage failed;
        try
        {
            failed = await Ask(resident);
        }
        finally
        {
            api.Emails.Failure = null;
        }

        await AssertAcceptedAsync(failed);
        Assert.Equal(HttpStatusCode.OK, (await Read(older)).StatusCode);
        Assert.Single(await LinksOf(resident));

        // The failed request took no slot: with the first link, two more still fill the hour.
        await Ask(resident);
        await Ask(resident);
        Assert.Equal(AccessLink.MaxPerWindow, api.Emails.SentTo(resident).Count);
    }

    [Fact]
    public async Task The_link_of_a_person_who_no_longer_exists_is_invalid()
    {
        var (link, token) = AccessLink.Issue(Guid.NewGuid(), api.Clock.GetUtcNow());
        await using (var scope = api.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.Add(link);
            await db.SaveChangesAsync();
        }

        await AssertInvalidAsync(token);
    }

    [Fact]
    public async Task A_fourth_request_within_the_hour_sends_nothing_and_after_the_hour_one_more_is_sent()
    {
        var (_, resident) = await CondoWithResidentAsync();
        for (var i = 0; i < AccessLink.MaxPerWindow; i++) await TokenAsync(resident);
        var third = LastTokenFor(resident);

        var fourth = await Ask(resident);

        Assert.Equal(HttpStatusCode.Accepted, fourth.StatusCode);
        Assert.Equal(AccessLink.MaxPerWindow, api.Emails.SentTo(resident).Count);
        Assert.Equal(HttpStatusCode.OK, (await Read(third)).StatusCode);

        await AgeLinksAsync(resident, TimeSpan.FromMinutes(61));
        await Ask(resident);

        Assert.Equal(AccessLink.MaxPerWindow + 1, api.Emails.SentTo(resident).Count);
    }

    [Fact]
    public async Task Requests_sent_at_once_send_no_more_than_the_cap_and_only_the_newest_link_stays_valid()
    {
        var (_, resident) = await CondoWithResidentAsync();
        api.Emails.Delay = TimeSpan.FromMilliseconds(300);
        HttpResponseMessage[] answers;
        try
        {
            answers = await Task.WhenAll(Enumerable.Range(0, 2 * AccessLink.MaxPerWindow).Select(_ => Ask(resident)));
        }
        finally
        {
            api.Emails.Delay = TimeSpan.Zero;
        }

        foreach (var answer in answers) await AssertAcceptedAsync(answer);
        var sent = api.Emails.SentTo(resident);
        Assert.Equal(AccessLink.MaxPerWindow, sent.Count);
        var links = await LinksOf(resident);
        Assert.Equal(AccessLink.MaxPerWindow, links.Count);
        var valid = new List<string>();
        foreach (var token in sent.Select(m => LinkInEmail().Match(m.Body).Groups[1].Value))
            if ((await Read(token)).StatusCode == HttpStatusCode.OK) valid.Add(token);
        Assert.Equal(links.MaxBy(l => l.CreatedAt)!.TokenHash, AccessLink.HashOf(Assert.Single(valid)));
    }

    [Fact]
    public async Task Uses_of_one_link_sent_at_once_open_one_session_and_set_one_password()
    {
        var (_, resident) = await CondoWithResidentAsync();
        var token = await TokenAsync(resident);
        var passwords = Enumerable.Range(0, 4).Select(i => $"{Password}-{i}").ToArray();

        var answers = await Task.WhenAll(passwords.Select(p => Use(token, p)));

        var winner = Assert.Single(Enumerable.Range(0, answers.Length), i => answers[i].StatusCode == HttpStatusCode.OK);
        foreach (var refused in answers.Where((_, i) => i != winner))
            Assert.Equal((HttpStatusCode.Unauthorized, "auth.invalid_link"), await Error(refused));
        Assert.Equal(HttpStatusCode.OK, (await SignIn(resident, passwords[winner])).StatusCode);
        foreach (var loser in passwords.Where((_, i) => i != winner))
            Assert.Equal(HttpStatusCode.Unauthorized, (await SignIn(resident, loser)).StatusCode);
    }

    [Fact]
    public async Task A_lookalike_of_the_e_mail_sends_the_link_only_to_the_stored_address()
    {
        var (_, resident) = await CondoWithResidentAsync();
        // A full-width "m": the same address once folded, so it finds the resident.
        var lookalike = "\uFF4D" + resident[1..];

        await AssertAcceptedAsync(await Ask(lookalike));

        Assert.False(api.Emails.Received(lookalike));
        Assert.Single(api.Emails.SentTo(resident));
    }

    [Fact]
    public async Task A_lookalike_of_an_administrator_e_mail_sends_nothing()
    {
        var (condoId, _) = await CondoWithResidentAsync();
        await api.AddMemberAsync(condoId, ApiFixture.AdminEmail, Role.Resident);
        var before = api.Emails.SentTo(ApiFixture.AdminEmail).Count;

        var lookalike = "\uFF41" + ApiFixture.AdminEmail[1..];

        await AssertAcceptedAsync(await Ask(lookalike));

        Assert.False(api.Emails.Received(lookalike));
        Assert.Equal(before, api.Emails.SentTo(ApiFixture.AdminEmail).Count);
    }

    [Fact]
    public async Task A_new_link_makes_the_older_one_invalid()
    {
        var (_, resident) = await CondoWithResidentAsync();
        var older = await TokenAsync(resident);
        var newer = await TokenAsync(resident);

        await AssertInvalidAsync(older);
        Assert.Equal(HttpStatusCode.OK, (await Read(newer)).StatusCode);
    }

    [Fact]
    public async Task Using_the_link_sets_the_password_and_opens_the_session()
    {
        var (condoId, resident) = await CondoWithResidentAsync();
        var token = await TokenAsync(resident);

        var used = await Use(token, Password);

        Assert.Equal(HttpStatusCode.OK, used.StatusCode);
        var session = await Body(used);
        Assert.Equal(("Resident", condoId), (session.GetProperty("role").GetString(), session.GetProperty("condoId").GetGuid()));
        Assert.Equal(HttpStatusCode.OK, (await SignIn(resident, Password)).StatusCode);
        Assert.NotNull((await LinkOf(token)).UsedAt);
    }

    [Fact]
    public async Task A_person_of_two_condos_chooses_one_and_only_then_the_link_is_spent()
    {
        var (first, resident) = await CondoWithResidentAsync();
        var (second, _) = await api.RegisterCondoAsync("Edifício Segundo", Mail("sindico"));
        await api.AddMemberAsync(second, resident, Role.Counselor);
        var token = await TokenAsync(resident);

        var asked = await Use(token, Password);

        var question = await Body(asked);
        Assert.Equal((HttpStatusCode.Conflict, "auth.condo_required"), (asked.StatusCode, question.GetProperty("error_code").GetString()));
        var condos = question.GetProperty("condos").EnumerateArray().Select(c => c.GetProperty("id").GetGuid()).ToHashSet();
        Assert.Equal([first, second], condos);
        Assert.Null((await LinkOf(token)).UsedAt);
        Assert.Equal(HttpStatusCode.Unauthorized, (await SignIn(resident, Password)).StatusCode);

        var chosen = await Use(token, Password, second);

        Assert.Equal(HttpStatusCode.OK, chosen.StatusCode);
        var session = await Body(chosen);
        Assert.Equal(("Counselor", second), (session.GetProperty("role").GetString(), session.GetProperty("condoId").GetGuid()));
        Assert.NotNull((await LinkOf(token)).UsedAt);
        Assert.Equal(HttpStatusCode.OK, (await SignIn(resident, Password, second)).StatusCode);
        await AssertInvalidAsync(token);
    }

    [Fact]
    public async Task A_condo_the_person_is_not_of_opens_nothing_and_keeps_the_link()
    {
        var (_, resident) = await CondoWithResidentAsync();
        var (other, _) = await api.RegisterCondoAsync("Edifício Alheio", Mail("sindico"));
        var token = await TokenAsync(resident);

        var refused = await Use(token, Password, other);

        Assert.Equal((HttpStatusCode.Unauthorized, "auth.no_condo"), await Error(refused));
        Assert.Null((await LinkOf(token)).UsedAt);
        Assert.Equal(HttpStatusCode.Unauthorized, (await SignIn(resident, Password)).StatusCode);
    }

    [Fact]
    public async Task The_link_never_gives_the_administrator_session()
    {
        var (condoId, _) = await CondoWithResidentAsync();
        await api.AddMemberAsync(condoId, ApiFixture.AdminEmail, Role.Resident);
        var (link, token) = AccessLink.Issue(await UserIdOf(ApiFixture.AdminEmail), api.Clock.GetUtcNow());
        await using (var scope = api.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.Add(link);
            await db.SaveChangesAsync();
        }

        await AssertInvalidAsync(token);
        Assert.Null((await LinkOf(token)).UsedAt);
    }

    [Fact]
    public async Task A_used_link_is_invalid()
    {
        var (_, resident) = await CondoWithResidentAsync();
        var token = await TokenAsync(resident);
        Assert.Equal(HttpStatusCode.OK, (await Use(token, Password)).StatusCode);

        await AssertInvalidAsync(token);
    }

    [Fact]
    public async Task An_expired_link_is_invalid()
    {
        var (_, resident) = await CondoWithResidentAsync();
        var token = await TokenAsync(resident);
        await using (var scope = api.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var link = await db.Set<AccessLink>().SingleAsync(l => l.TokenHash == AccessLink.HashOf(token));
            db.Entry(link).Property(l => l.ExpiresAt).CurrentValue = api.Clock.GetUtcNow().AddMinutes(-1);
            await db.SaveChangesAsync();
        }

        await AssertInvalidAsync(token);
    }

    [Fact]
    public async Task The_link_of_a_person_removed_from_every_condo_reads_but_opens_nothing()
    {
        var (condoId, resident) = await CondoWithResidentAsync();
        var token = await TokenAsync(resident);
        var userId = await UserIdOf(resident);
        await using (var scope = api.Services.CreateAsyncScope())
        {
            scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.Remove(await db.Set<Membership>().SingleAsync(m => m.UserId == userId));
            await db.SaveChangesAsync();
        }

        Assert.Equal(HttpStatusCode.OK, (await Read(token)).StatusCode);
        Assert.Equal((HttpStatusCode.Unauthorized, "auth.no_condo"), await Error(await Use(token, Password)));
        Assert.Null((await LinkOf(token)).UsedAt);
        Assert.Equal(HttpStatusCode.Unauthorized, (await SignIn(resident, Password)).StatusCode);
    }

    [Theory]
    [InlineData("garbage")]
    [InlineData("")]
    [InlineData(null)]
    public async Task A_token_that_was_never_issued_is_invalid(string? token) => await AssertInvalidAsync(token);

    [Fact]
    public async Task Using_the_link_clears_a_lock()
    {
        var (_, resident) = await CondoWithResidentAsync();
        await api.SetPasswordAsync(resident, "a senha antiga");
        for (var i = 0; i < PasswordLock.MaxFailures; i++) await SignIn(resident, "senha errada " + i);
        Assert.Equal(HttpStatusCode.Unauthorized, (await SignIn(resident, "a senha antiga")).StatusCode);

        var used = await Use(await TokenAsync(resident), Password);

        Assert.Equal(HttpStatusCode.OK, used.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await SignIn(resident, Password)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await SignIn(resident, "a senha antiga")).StatusCode);
    }

    [Fact]
    public async Task A_short_password_keeps_the_link()
    {
        var (_, resident) = await CondoWithResidentAsync();
        var token = await TokenAsync(resident);

        var refused = await Use(token, "1234567");

        Assert.Equal((HttpStatusCode.BadRequest, "identity.password_too_short"), await Error(refused));
        Assert.Equal(HttpStatusCode.OK, (await Read(token)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await Use(token, Password)).StatusCode);
    }

    [Fact]
    public async Task The_password_is_kept_exactly_as_typed()
    {
        var (_, resident) = await CondoWithResidentAsync();

        Assert.Equal(HttpStatusCode.OK, (await Use(await TokenAsync(resident), "  segredo  ")).StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await SignIn(resident, "  segredo  ")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await SignIn(resident, "segredo")).StatusCode);
    }
}
