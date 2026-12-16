using System.Net;
using Sindico.Common.Endpoints;
using Sindico.Common.Results;
using Sindico.Common.Security;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Localization;
using Microsoft.Extensions.Time.Testing;

namespace Sindico.UnitTests.Common;

public class AttemptLimiterTests
{
    private static readonly AttemptLimit Limit = new("test", 3, TimeSpan.FromMinutes(15));

    private readonly FakeTimeProvider _clock = new(new DateTimeOffset(2026, 12, 16, 15, 0, 0, TimeSpan.Zero));

    [Fact]
    public void Attempts_up_to_the_limit_are_admitted_and_the_next_is_refused()
    {
        var limiter = new AttemptLimiter(_clock);

        var admitted = Enumerable.Range(0, 3).Select(i => limiter.TryAttempt(Limit, "a", out _)).ToList();
        var refused = !limiter.TryAttempt(Limit, "a", out var retryAfter);

        Assert.All(admitted, Assert.True);
        Assert.True(refused);
        Assert.Equal(TimeSpan.FromMinutes(15), retryAfter);
    }

    [Fact]
    public void The_window_slides_with_the_clock_and_frees_one_attempt_at_a_time()
    {
        var limiter = new AttemptLimiter(_clock);
        limiter.TryAttempt(Limit, "a", out _);
        _clock.Advance(TimeSpan.FromMinutes(5));
        limiter.TryAttempt(Limit, "a", out _);
        limiter.TryAttempt(Limit, "a", out _);

        _clock.Advance(TimeSpan.FromMinutes(10) - TimeSpan.FromSeconds(1));
        Assert.False(limiter.TryAttempt(Limit, "a", out var retryAfter));
        Assert.Equal(TimeSpan.FromSeconds(1), retryAfter);

        _clock.Advance(TimeSpan.FromSeconds(1));
        Assert.True(limiter.TryAttempt(Limit, "a", out _));
        Assert.False(limiter.TryAttempt(Limit, "a", out retryAfter));
        Assert.Equal(TimeSpan.FromMinutes(5), retryAfter);
    }

    [Fact]
    public void A_refused_attempt_does_not_push_the_window_further()
    {
        var limiter = new AttemptLimiter(_clock);
        for (var i = 0; i < 3; i++) limiter.TryAttempt(Limit, "a", out _);

        for (var i = 0; i < 10; i++)
        {
            _clock.Advance(TimeSpan.FromMinutes(1));
            limiter.TryAttempt(Limit, "a", out _);
        }

        _clock.Advance(TimeSpan.FromMinutes(5));
        Assert.True(limiter.TryAttempt(Limit, "a", out _));
    }

    [Fact]
    public void Each_key_and_each_limit_count_apart()
    {
        var limiter = new AttemptLimiter(_clock);
        var other = Limit with { Name = "other" };
        for (var i = 0; i < 3; i++) limiter.TryAttempt(Limit, "a", out _);

        Assert.True(limiter.TryAttempt(Limit, "b", out _));
        Assert.True(limiter.TryAttempt(other, "a", out _));
        Assert.False(limiter.TryAttempt(Limit, "a", out _));
    }

    [Fact]
    public void Keys_whose_window_has_passed_are_forgotten()
    {
        var limiter = new AttemptLimiter(_clock);
        limiter.TryAttempt(Limit, "a", out _);
        limiter.TryAttempt(Limit, "b", out _);
        Assert.Equal(2, limiter.TrackedKeys);

        _clock.Advance(AttemptLimiter.SweepEvery + Limit.Window);
        limiter.TryAttempt(Limit, "c", out _);

        Assert.Equal(1, limiter.TrackedKeys);
    }

    [Fact]
    public void Keys_are_swept_once_every_period_and_not_at_every_attempt()
    {
        var limiter = new AttemptLimiter(_clock);
        var shorter = new AttemptLimit("shorter", 1, TimeSpan.FromMinutes(1));
        limiter.TryAttempt(shorter, "a", out _);

        _clock.Advance(TimeSpan.FromMinutes(2));
        limiter.TryAttempt(shorter, "b", out _);
        Assert.Equal(2, limiter.TrackedKeys);

        _clock.Advance(AttemptLimiter.SweepEvery - TimeSpan.FromMinutes(2));
        limiter.TryAttempt(shorter, "c", out _);
        Assert.Equal(1, limiter.TrackedKeys);
    }

    [Fact]
    public async Task The_address_filter_lets_the_handler_run_until_the_limit_and_then_answers_429()
    {
        var filter = new AddressLimitFilter(Limit with { Attempts = 1 });
        var services = Http().RequestServices;
        var limiter = new AttemptLimiter(_clock);
        var handled = 0;
        EndpointFilterDelegate handler = _ => { handled++; return ValueTask.FromResult<object?>("handled"); };
        EndpointFilterInvocationContext Call()
        {
            var http = new DefaultHttpContext { RequestServices = new Provider(services, limiter) };
            http.Connection.RemoteIpAddress = IPAddress.Parse("203.0.113.7");
            return new DefaultEndpointFilterInvocationContext(http);
        }

        var first = await filter.InvokeAsync(Call(), handler);
        var second = await filter.InvokeAsync(Call(), handler);

        Assert.Equal("handled", first);
        Assert.Equal(429, Assert.IsType<ProblemHttpResult>(second).StatusCode);
        Assert.Equal(1, handled);
    }

    private sealed class Provider(IServiceProvider inner, AttemptLimiter limiter) : IServiceProvider
    {
        public object? GetService(Type serviceType) => serviceType == typeof(AttemptLimiter) ? limiter : inner.GetService(serviceType);
    }

    [Fact]
    public void A_key_still_inside_its_window_is_kept_by_the_sweep()
    {
        var limiter = new AttemptLimiter(_clock);
        var longer = new AttemptLimit("longer", 1, AttemptLimiter.SweepEvery * 3);
        limiter.TryAttempt(longer, "a", out _);

        _clock.Advance(AttemptLimiter.SweepEvery * 2);
        limiter.TryAttempt(Limit, "b", out _);

        Assert.Equal(2, limiter.TrackedKeys);
        Assert.False(limiter.TryAttempt(longer, "a", out _));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void A_limit_without_attempts_is_rejected(int attempts) =>
        Assert.Throws<ArgumentOutOfRangeException>(() => new AttemptLimit("x", attempts, TimeSpan.FromMinutes(1)));

    [Fact]
    public void A_limit_without_a_window_is_rejected() =>
        Assert.Throws<ArgumentOutOfRangeException>(() => new AttemptLimit("x", 1, TimeSpan.Zero));

    [Fact]
    public void A_refusal_answers_429_with_the_message_and_when_to_try_again()
    {
        var limiter = new AttemptLimiter(_clock);
        var http = Http();
        limiter.TryAttempt(Limit with { Attempts = 1 }, "a", out _);
        _clock.Advance(TimeSpan.FromSeconds(90.5));

        var refusal = limiter.Refusal(Limit with { Attempts = 1 }, "a", http);

        var problem = Assert.IsType<ProblemHttpResult>(refusal);
        Assert.Equal(429, problem.StatusCode);
        Assert.Equal(SecurityErrors.TooManyAttempts.Code, problem.ProblemDetails.Extensions["error_code"]);
        Assert.Equal("810", http.Response.Headers.RetryAfter.ToString());
    }

    [Fact]
    public void An_admitted_attempt_has_no_refusal()
    {
        var limiter = new AttemptLimiter(_clock);
        var http = Http();

        Assert.Null(limiter.Refusal(Limit, "a", http));
        Assert.False(http.Response.Headers.ContainsKey("Retry-After"));
    }

    [Theory]
    [InlineData("203.0.113.7", "203.0.113.7")]
    [InlineData("::ffff:203.0.113.7", "203.0.113.7")]
    [InlineData("2001:db8:1:2:aaaa:bbbb:cccc:dddd", "2001:db8:1:2::/64")]
    [InlineData("2001:db8:1:2::1", "2001:db8:1:2::/64")]
    public void The_address_of_a_client_is_its_IPv4_or_its_IPv6_network(string remote, string expected)
    {
        var http = new DefaultHttpContext();
        http.Connection.RemoteIpAddress = IPAddress.Parse(remote);

        Assert.Equal(expected, ClientAddress.Of(http));
    }

    [Fact]
    public void A_client_without_an_address_shares_one_key() =>
        Assert.Equal(ClientAddress.Unknown, ClientAddress.Of(new DefaultHttpContext()));

    private static DefaultHttpContext Http() => new()
    {
        RequestServices = new ServiceCollection()
            .AddLogging()
            .AddLocalization(options => options.ResourcesPath = "Resources")
            .AddSingleton(sp => new ErrorLocalizer(sp.GetRequiredService<IStringLocalizerFactory>(), [typeof(Error).Assembly]))
            .BuildServiceProvider(),
    };
}
