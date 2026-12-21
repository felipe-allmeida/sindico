using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Sindico.Common.Email;
using Sindico.Identity.Domain;
using Sindico.Persistence;

namespace Sindico.IntegrationTests;

/// <summary>
///     Covers where a sign-in code is sent and what a failed send leaves behind.
/// </summary>
[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class EmailCodeTests(ApiFixture api)
{
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private Task<HttpResponseMessage> Ask(string email) =>
        api.Anonymous().PostAsJsonAsync("/auth/request-code", new { email });

    private Task<HttpResponseMessage> Verify(string email, string code) =>
        api.Anonymous().PostAsJsonAsync("/auth/verify-code", new { email, code });

    /// <summary>
    ///     Registers a condo and returns the e-mail of its manager, who has not asked for a code yet.
    /// </summary>
    private async Task<string> ManagerAsync()
    {
        var email = Mail("sindica");
        await api.RegisterCondoAsync("Edifício Código", email);
        return email;
    }

    private async Task<List<LoginCode>> CodesOf(string email)
    {
        await using var scope = api.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await db.Set<LoginCode>().AsNoTracking().Where(c => c.Email == email).ToListAsync();
    }

    [Fact]
    public async Task A_lookalike_of_the_e_mail_sends_the_code_only_to_the_stored_address_where_it_still_works()
    {
        var manager = await ManagerAsync();
        // A full-width "s": the same address once folded, so it finds the manager.
        var lookalike = "\uFF53" + manager[1..];

        Assert.Equal(HttpStatusCode.Accepted, (await Ask(lookalike)).StatusCode);

        Assert.False(api.Emails.Received(lookalike));
        Assert.Equal(manager, Assert.Single(await CodesOf(manager)).Email);
        Assert.Equal(HttpStatusCode.OK, (await Verify(manager, api.Emails.LastCodeFor(manager))).StatusCode);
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
    public async Task A_failed_send_answers_the_same_and_keeps_no_code(string kind)
    {
        var manager = await ManagerAsync();
        Assert.Equal(HttpStatusCode.Accepted, (await Ask(manager)).StatusCode);
        api.Emails.Failure = FailureOf(kind);
        HttpResponseMessage failed;
        try
        {
            failed = await Ask(manager);
        }
        finally
        {
            api.Emails.Failure = null;
        }

        Assert.Equal(HttpStatusCode.Accepted, failed.StatusCode);
        Assert.Single(await CodesOf(manager));
    }

    [Fact]
    public async Task A_failed_send_keeps_the_previous_code_working()
    {
        var manager = await ManagerAsync();
        await Ask(manager);
        var first = api.Emails.LastCodeFor(manager);
        api.Emails.Failure = new EmailNotSentException(500);
        try
        {
            await Ask(manager);
        }
        finally
        {
            api.Emails.Failure = null;
        }

        Assert.Equal(HttpStatusCode.OK, (await Verify(manager, first)).StatusCode);
    }

    [Fact]
    public async Task A_person_gets_no_more_codes_within_the_hour_than_the_limit_and_the_answer_does_not_say_so()
    {
        var resident = $"morador-{Guid.NewGuid():N}@exemplo.test";
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Códigos", $"sindica-{Guid.NewGuid():N}@exemplo.test");
        await api.AddMemberAsync(condoId, resident, Role.Resident);
        await using (var scope = api.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var now = api.Clock.GetUtcNow();
            for (var i = 0; i < LoginCode.MaxPerWindow - 1; i++) db.Add(LoginCode.Issue(resident, "000000", now.AddMinutes(-30)));
            db.Add(LoginCode.Issue(resident, "000000", now - LoginCode.Window));
            await db.SaveChangesAsync();
        }

        var last = await api.Anonymous().PostAsJsonAsync("/auth/request-code", new { email = resident });
        var beyond = await api.Anonymous().PostAsJsonAsync("/auth/request-code", new { email = resident });

        Assert.Equal((HttpStatusCode.Accepted, HttpStatusCode.Accepted), (last.StatusCode, beyond.StatusCode));
        Assert.Equal(1, api.Emails.CountFor(resident));
    }

    [Fact]
    public async Task A_code_for_an_e_mail_corrected_meanwhile_is_refused()
    {
        var (manager, wrong) = ($"sindica-{Guid.NewGuid():N}@exemplo.test", $"morador-{Guid.NewGuid():N}@exemplo.test");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Códigos", manager);
        await api.AddMemberAsync(condoId, wrong, Role.Resident);
        var desk = await api.LoginAsync(manager);
        var member = (await desk.GetFromJsonAsync<JsonElement>("/members")).EnumerateArray().Single(m => m.GetProperty("email").GetString() == wrong);
        (await api.Anonymous().PostAsJsonAsync("/auth/request-code", new { email = wrong })).EnsureSuccessStatusCode();
        (await desk.PutAsJsonAsync($"/members/{member.GetProperty("userId").GetString()}/email", new { email = $"moradora-{Guid.NewGuid():N}@exemplo.test" })).EnsureSuccessStatusCode();

        var refused = await api.Anonymous().PostAsJsonAsync("/auth/verify-code", new { email = wrong, code = api.Emails.LastCodeFor(wrong) });

        Assert.Equal(HttpStatusCode.Unauthorized, refused.StatusCode);
    }
}
