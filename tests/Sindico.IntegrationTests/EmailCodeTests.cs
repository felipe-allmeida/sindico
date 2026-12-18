using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Sindico.Common.Email;
using Sindico.Identity.Domain;
using Sindico.Persistence;

namespace Sindico.IntegrationTests;

/// <summary>
///     Covers how many sign-in codes an e-mail is sent and what a failed send leaves behind.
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
    public async Task A_fourth_unused_code_within_the_hour_sends_nothing_and_using_one_lets_another_go()
    {
        var manager = await ManagerAsync();
        for (var i = 0; i < LoginCode.MaxUnusedPerWindow; i++) Assert.Equal(HttpStatusCode.Accepted, (await Ask(manager)).StatusCode);
        var third = api.Emails.LastCodeFor(manager);

        var fourth = await Ask(manager);

        Assert.Equal(HttpStatusCode.Accepted, fourth.StatusCode);
        Assert.Equal(LoginCode.MaxUnusedPerWindow, api.Emails.SentTo(manager).Count);
        Assert.Equal(LoginCode.MaxUnusedPerWindow, (await CodesOf(manager)).Count);

        Assert.Equal(HttpStatusCode.OK, (await Verify(manager, third)).StatusCode);
        Assert.Equal(HttpStatusCode.Accepted, (await Ask(manager)).StatusCode);
        Assert.Equal(LoginCode.MaxUnusedPerWindow + 1, api.Emails.SentTo(manager).Count);
        await Ask(manager);
        Assert.Equal(LoginCode.MaxUnusedPerWindow + 1, api.Emails.SentTo(manager).Count);

        await api.AgeLoginCodesAsync(manager, TimeSpan.FromMinutes(61));
        Assert.Equal(HttpStatusCode.Accepted, (await Ask(manager)).StatusCode);

        Assert.Equal(LoginCode.MaxUnusedPerWindow + 2, api.Emails.SentTo(manager).Count);
    }

    [Fact]
    public async Task Past_the_ceiling_of_the_hour_nothing_is_sent_even_when_every_code_was_used()
    {
        var manager = await ManagerAsync();
        for (var i = 0; i < LoginCode.MaxPerWindow; i++)
        {
            await Ask(manager);
            Assert.Equal(HttpStatusCode.OK, (await Verify(manager, api.Emails.LastCodeFor(manager))).StatusCode);
        }

        var past = await Ask(manager);

        Assert.Equal(HttpStatusCode.Accepted, past.StatusCode);
        Assert.Equal(LoginCode.MaxPerWindow, api.Emails.SentTo(manager).Count);
        Assert.Equal(LoginCode.MaxPerWindow, (await CodesOf(manager)).Count);
    }

    [Fact]
    public async Task A_lookalike_of_the_e_mail_sends_the_code_only_to_the_stored_address_where_it_still_works()
    {
        var manager = await ManagerAsync();
        // A full-width "s": the database compares without width, so it finds the manager.
        var lookalike = "\uFF53" + manager[1..];

        Assert.Equal(HttpStatusCode.Accepted, (await Ask(lookalike)).StatusCode);

        Assert.False(api.Emails.Received(lookalike));
        Assert.Equal(manager, Assert.Single(await CodesOf(manager)).Email);
        Assert.Equal(HttpStatusCode.OK, (await Verify(manager, api.Emails.LastCodeFor(manager))).StatusCode);
    }

    [Fact]
    public async Task Codes_asked_at_once_send_no_more_than_the_cap()
    {
        var manager = await ManagerAsync();
        api.Emails.Delay = TimeSpan.FromMilliseconds(300);
        HttpResponseMessage[] answers;
        try
        {
            answers = await Task.WhenAll(Enumerable.Range(0, 2 * LoginCode.MaxUnusedPerWindow).Select(_ => Ask(manager)));
        }
        finally
        {
            api.Emails.Delay = TimeSpan.Zero;
        }

        Assert.All(answers, a => Assert.Equal(HttpStatusCode.Accepted, a.StatusCode));
        Assert.Equal(LoginCode.MaxUnusedPerWindow, api.Emails.SentTo(manager).Count);
        Assert.Equal(LoginCode.MaxUnusedPerWindow, (await CodesOf(manager)).Count);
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
    public async Task A_failed_send_answers_the_same_keeps_no_code_and_takes_no_slot(string kind)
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

        // With the first code, two more still reach the unused ones allowed in the hour.
        await Ask(manager);
        await Ask(manager);
        Assert.Equal(LoginCode.MaxUnusedPerWindow, api.Emails.SentTo(manager).Count);
        Assert.Equal(LoginCode.MaxUnusedPerWindow, (await CodesOf(manager)).Count);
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
