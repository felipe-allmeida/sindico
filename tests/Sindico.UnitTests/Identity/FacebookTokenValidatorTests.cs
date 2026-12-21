using System.Net;
using System.Text;
using Sindico.Identity.Contracts;
using Sindico.Identity.Infrastructure;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Sindico.UnitTests.Identity;

public class FacebookTokenValidatorTests
{
    private const string AppId = "1234567890";
    private const string AppSecret = "s3cret-app-secret";

    private sealed class StubHandler(Func<HttpRequestMessage, HttpResponseMessage> respond) : HttpMessageHandler
    {
        public List<Uri> Requests { get; } = [];

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Requests.Add(request.RequestUri!);
            return Task.FromResult(respond(request));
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

    private static HttpResponseMessage Json(string body, HttpStatusCode status = HttpStatusCode.OK) =>
        new(status) { Content = new StringContent(body, Encoding.UTF8, "application/json") };

    private static string Debug(string appId = AppId, bool valid = true)
    {
        var isValid = valid ? "true" : "false";
        return $$$"""{"data":{"app_id":"{{{appId}}}","is_valid":{{{isValid}}}}}""";
    }

    private static FacebookTokenValidator Validator(
        StubHandler handler, ILogger<FacebookTokenValidator>? logger = null, string appId = AppId, string appSecret = AppSecret) =>
        new(new HttpClient(handler), Options.Create(new FacebookOptions { AppId = appId, AppSecret = appSecret }),
            logger ?? NullLogger<FacebookTokenValidator>.Instance);

    private static HttpResponseMessage Graph(HttpRequestMessage request, string debug, string me) =>
        request.RequestUri!.AbsolutePath.EndsWith("debug_token", StringComparison.Ordinal) ? Json(debug) : Json(me);

    [Theory]
    [InlineData("", "secret", false)]
    [InlineData("1234", "", false)]
    [InlineData("  ", "secret", false)]
    [InlineData("1234", "  ", false)]
    [InlineData("1234", "secret", true)]
    public void It_is_on_only_when_both_the_app_id_and_the_secret_are_set(string appId, string appSecret, bool expected) =>
        Assert.Equal(expected, Validator(new StubHandler(_ => Json("{}")), appId: appId, appSecret: appSecret).IsConfigured);

    [Fact]
    public async Task A_token_of_this_app_gives_the_e_mail_of_the_account()
    {
        var handler = new StubHandler(r => Graph(r, Debug(), """{"id":"1","email":"ana@exemplo.test"}"""));

        var identity = await Validator(handler).ValidateAsync("user-token", CancellationToken.None);

        Assert.Equal(new FacebookIdentity("ana@exemplo.test"), identity);
        Assert.Equal(2, handler.Requests.Count);
        Assert.Equal("graph.facebook.com", handler.Requests[0].Host);
        Assert.Equal("/debug_token", handler.Requests[0].AbsolutePath);
        Assert.Contains("input_token=user-token", handler.Requests[0].Query);
        Assert.Contains($"access_token={AppId}|{AppSecret}", Uri.UnescapeDataString(handler.Requests[0].Query));
        Assert.Equal("/me", handler.Requests[1].AbsolutePath);
        Assert.Contains("fields=email", handler.Requests[1].Query);
        Assert.Contains("access_token=user-token", handler.Requests[1].Query);
        Assert.DoesNotContain(AppSecret, handler.Requests[1].ToString());
    }

    [Fact]
    public async Task An_account_without_e_mail_gives_an_identity_without_e_mail()
    {
        var handler = new StubHandler(r => Graph(r, Debug(), """{"id":"1"}"""));

        var identity = await Validator(handler).ValidateAsync("user-token", CancellationToken.None);

        Assert.Equal(new FacebookIdentity(null), identity);
    }

    [Fact]
    public async Task A_token_issued_to_another_app_is_refused_without_asking_for_the_e_mail()
    {
        var handler = new StubHandler(r => Graph(r, Debug("999"), """{"email":"ana@exemplo.test"}"""));

        var identity = await Validator(handler).ValidateAsync("user-token", CancellationToken.None);

        Assert.Null(identity);
        Assert.Single(handler.Requests);
    }

    [Fact]
    public async Task A_token_Facebook_says_is_not_valid_is_refused_without_asking_for_the_e_mail()
    {
        var handler = new StubHandler(r => Graph(r, Debug(valid: false), """{"email":"ana@exemplo.test"}"""));

        var identity = await Validator(handler).ValidateAsync("user-token", CancellationToken.None);

        Assert.Null(identity);
        Assert.Single(handler.Requests);
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("""{"data":{"is_valid":true}}""")]
    [InlineData("""{"error":{"message":"Invalid OAuth access token."}}""")]
    [InlineData("not json")]
    public async Task An_answer_without_the_proof_is_refused(string body)
    {
        var handler = new StubHandler(_ => Json(body));

        Assert.Null(await Validator(handler).ValidateAsync("user-token", CancellationToken.None));
    }

    [Fact]
    public async Task A_refusal_from_Facebook_gives_no_identity()
    {
        var handler = new StubHandler(_ => Json("""{"error":{}}""", HttpStatusCode.BadRequest));

        Assert.Null(await Validator(handler).ValidateAsync("user-token", CancellationToken.None));
    }

    [Fact]
    public async Task A_failure_of_the_e_mail_request_gives_no_identity()
    {
        var handler = new StubHandler(r =>
            r.RequestUri!.AbsolutePath.EndsWith("debug_token", StringComparison.Ordinal) ? Json(Debug()) : Json("{}", HttpStatusCode.BadGateway));

        Assert.Null(await Validator(handler).ValidateAsync("user-token", CancellationToken.None));
    }

    [Fact]
    public async Task Nothing_is_asked_when_it_is_not_configured()
    {
        var handler = new StubHandler(_ => Json(Debug()));

        var identity = await Validator(handler, appSecret: "").ValidateAsync("user-token", CancellationToken.None);

        Assert.Null(identity);
        Assert.Empty(handler.Requests);
    }

    [Fact]
    public async Task The_app_secret_never_appears_in_a_logged_message()
    {
        var logger = new CapturingLogger<FacebookTokenValidator>();
        var refused = new StubHandler(r => Graph(r, Debug("999"), "{}"));
        var invalid = new StubHandler(r => Graph(r, Debug(valid: false), "{}"));
        var failing = new StubHandler(r => throw new HttpRequestException($"Could not reach {r.RequestUri}"));
        var badStatus = new StubHandler(_ => Json("{}", HttpStatusCode.BadRequest));

        foreach (var handler in new[] { refused, invalid, failing, badStatus })
            await Validator(handler, logger).ValidateAsync("user-token", CancellationToken.None);

        Assert.NotEmpty(logger.Messages);
        Assert.All(logger.Messages, message => Assert.DoesNotContain(AppSecret, message));
    }
}
