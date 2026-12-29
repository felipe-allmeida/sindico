using System.Net;
using System.Text.Json;
using Sindico.Common.Infrastructure.Email;
using Sindico.Common.Email;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Sindico.UnitTests.Email;

public class ResendEmailSenderTests
{
    private const string ApiKey = "re_fake-key-for-tests";
    private const string From = "Sindico <no-reply@exemplo.test>";
    private const string To = "ana@exemplo.test";
    private const string Subject = "Your access link";
    private const string Body = "Open https://exemplo.test/app/secret-link to set your password.";

    private sealed class StubHandler(HttpStatusCode status) : HttpMessageHandler
    {
        public List<HttpRequestMessage> Requests { get; } = [];

        public List<string> Bodies { get; } = [];

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Requests.Add(request);
            Bodies.Add(request.Content is null ? "" : await request.Content.ReadAsStringAsync(cancellationToken));
            return new HttpResponseMessage(status) { Content = new StringContent("{\"message\":\"" + To + " " + ApiKey + "\"}") };
        }
    }

    private sealed class CapturingLogger<T> : ILogger<T>
    {
        public List<string> Messages { get; } = [];

        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter) =>
            Messages.Add(formatter(state, exception) + exception);
    }

    private static ResendEmailSender Sender(StubHandler handler, ILogger<ResendEmailSender>? logger = null) =>
        new(new HttpClient(handler), Options.Create(new ResendOptions { ApiKey = ApiKey, From = From }),
            logger ?? NullLogger<ResendEmailSender>.Instance);

    [Theory]
    [InlineData("", "from@exemplo.test", false)]
    [InlineData("key", "", false)]
    [InlineData("  ", "from@exemplo.test", false)]
    [InlineData("key", "  ", false)]
    [InlineData("key", "from@exemplo.test", true)]
    public void It_is_on_only_when_both_the_key_and_the_sender_are_set(string apiKey, string from, bool expected) =>
        Assert.Equal(expected, new ResendOptions { ApiKey = apiKey, From = from }.IsConfigured);

    [Fact]
    public void The_sender_says_it_is_configured() =>
        Assert.True(Sender(new StubHandler(HttpStatusCode.OK)).IsConfigured);

    [Fact]
    public async Task A_message_is_one_authorized_post_to_Resend_with_the_json_body()
    {
        var handler = new StubHandler(HttpStatusCode.OK);

        await Sender(handler).SendAsync(To, Subject, Body, CancellationToken.None);

        var request = Assert.Single(handler.Requests);
        Assert.Equal(HttpMethod.Post, request.Method);
        Assert.Equal("https://api.resend.com/emails", request.RequestUri!.ToString());
        Assert.Equal("Bearer", request.Headers.Authorization!.Scheme);
        Assert.Equal(ApiKey, request.Headers.Authorization.Parameter);
        using var json = JsonDocument.Parse(handler.Bodies[0]);
        Assert.Equal(From, json.RootElement.GetProperty("from").GetString());
        Assert.Equal([To], json.RootElement.GetProperty("to").EnumerateArray().Select(e => e.GetString()));
        Assert.Equal(Subject, json.RootElement.GetProperty("subject").GetString());
        Assert.Equal(Body, json.RootElement.GetProperty("text").GetString());
    }

    [Fact]
    public async Task A_refusal_throws_with_the_status_and_logs_nothing_about_the_message()
    {
        var handler = new StubHandler(HttpStatusCode.UnprocessableEntity);
        var logger = new CapturingLogger<ResendEmailSender>();

        var error = await Assert.ThrowsAsync<EmailNotSentException>(
            () => Sender(handler, logger).SendAsync(To, Subject, Body, CancellationToken.None));

        Assert.Equal(422, error.Status);
        Assert.NotEmpty(logger.Messages);
        Assert.Contains(logger.Messages, m => m.Contains("422", StringComparison.Ordinal));
        Assert.All(logger.Messages, m =>
        {
            Assert.DoesNotContain(ApiKey, m);
            Assert.DoesNotContain(To, m);
            Assert.DoesNotContain(Body, m);
            Assert.DoesNotContain("secret-link", m);
        });
        Assert.DoesNotContain(ApiKey, error.Message);
        Assert.DoesNotContain(To, error.Message);
    }

    [Fact]
    public async Task A_message_that_is_sent_logs_nothing_about_it()
    {
        var logger = new CapturingLogger<ResendEmailSender>();

        await Sender(new StubHandler(HttpStatusCode.OK), logger).SendAsync(To, Subject, Body, CancellationToken.None);

        Assert.All(logger.Messages, m =>
        {
            Assert.DoesNotContain(ApiKey, m);
            Assert.DoesNotContain(To, m);
            Assert.DoesNotContain(Body, m);
        });
    }

    private sealed class SilentHandler : HttpMessageHandler
    {
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            await Task.Delay(Timeout.Infinite, ct);
            return new HttpResponseMessage();
        }
    }

    /// <summary>
    ///     Callers let a cancellation through, as the request being abandoned; a slow provider is not that.
    /// </summary>
    [Fact]
    public async Task No_answer_in_time_is_a_message_not_sent_and_not_a_cancellation()
    {
        var http = new HttpClient(new SilentHandler()) { Timeout = TimeSpan.FromMilliseconds(50) };
        var logger = new CapturingLogger<ResendEmailSender>();
        var sender = new ResendEmailSender(http, Options.Create(new ResendOptions { ApiKey = ApiKey, From = "Sindico <nao-responda@predio.test>" }), logger);

        var error = await Assert.ThrowsAsync<EmailNotSentException>(() => sender.SendAsync(To, Subject, Body, CancellationToken.None));

        Assert.Null(error.Status);
        Assert.IsType<TimeoutException>(error.InnerException);
        Assert.DoesNotContain(To, Assert.Single(logger.Messages));
    }

    [Fact]
    public async Task A_request_abandoned_by_the_caller_stays_a_cancellation()
    {
        using var abandoned = new CancellationTokenSource(TimeSpan.FromMilliseconds(50));
        var logger = new CapturingLogger<ResendEmailSender>();
        var sender = new ResendEmailSender(
            new HttpClient(new SilentHandler()), Options.Create(new ResendOptions { ApiKey = ApiKey, From = "Sindico <nao-responda@predio.test>" }), logger);

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => sender.SendAsync(To, Subject, Body, abandoned.Token));

        Assert.Empty(logger.Messages);
    }
}
