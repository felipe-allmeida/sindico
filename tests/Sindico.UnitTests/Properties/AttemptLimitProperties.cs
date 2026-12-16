using Sindico.Common.Security;
using FsCheck;
using FsCheck.Xunit;
using Microsoft.Extensions.Time.Testing;

namespace Sindico.UnitTests.Properties;

public class AttemptLimitProperties
{
    private static readonly DateTimeOffset Start = new(2026, 12, 16, 15, 0, 0, TimeSpan.Zero);

    /// <summary>
    ///     Verifies that, whatever the pace of the attempts, no window ever admits more than the limit and an attempt is
    ///     refused only when the window is full.
    /// </summary>
    [Property]
    public bool No_window_ever_admits_more_than_the_limit(PositiveInt attempts, PositiveInt windowSeconds, NonNegativeInt[] gapsInSeconds)
    {
        var limit = new AttemptLimit("p", attempts.Get % 10 + 1, TimeSpan.FromSeconds(windowSeconds.Get % 600 + 1));
        var clock = new FakeTimeProvider(Start);
        var limiter = new AttemptLimiter(clock);
        var admitted = new List<DateTimeOffset>();

        foreach (var gap in gapsInSeconds)
        {
            clock.Advance(TimeSpan.FromSeconds(gap.Get % 120));
            var now = clock.GetUtcNow();
            var inWindow = admitted.Count(t => t > now - limit.Window);

            if (limiter.TryAttempt(limit, "k", out var retryAfter))
            {
                if (inWindow >= limit.Attempts) return false;
                admitted.Add(now);
            }
            else if (inWindow < limit.Attempts || retryAfter <= TimeSpan.Zero || retryAfter > limit.Window)
            {
                return false;
            }
        }

        return true;
    }
}
