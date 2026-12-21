using System.Net;
using System.Net.Http.Json;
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
}
