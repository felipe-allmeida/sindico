using Sindico.Common.Security;

namespace Sindico.UnitTests.Common;

public class TokenLifetimeTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 16, 15, 0, 0, TimeSpan.Zero);
    private static readonly TimeSpan Tolerance = TimeSpan.FromSeconds(30);
    private static readonly DateTime Start = Now.UtcDateTime.AddHours(-1);
    private static readonly DateTime End = Now.UtcDateTime.AddHours(7);

    [Fact]
    public void A_token_between_its_start_and_its_end_is_current() =>
        Assert.True(TokenLifetime.IsCurrent(Start, End, Now, Tolerance));

    [Fact]
    public void A_token_without_a_start_is_current_until_its_end() =>
        Assert.True(TokenLifetime.IsCurrent(null, End, Now, Tolerance));

    [Fact]
    public void A_token_without_an_end_is_never_current() =>
        Assert.False(TokenLifetime.IsCurrent(Start, null, Now, Tolerance));

    [Fact]
    public void A_token_whose_start_is_after_its_end_is_not_current() =>
        Assert.False(TokenLifetime.IsCurrent(End, Start, Now, Tolerance));

    [Fact]
    public void A_token_that_starts_within_the_tolerance_is_already_current()
    {
        Assert.True(TokenLifetime.IsCurrent(Now.UtcDateTime + Tolerance, End, Now, Tolerance));
        Assert.False(TokenLifetime.IsCurrent(Now.UtcDateTime + Tolerance + TimeSpan.FromTicks(1), End, Now, Tolerance));
    }

    [Fact]
    public void A_token_that_ended_within_the_tolerance_is_still_current()
    {
        Assert.True(TokenLifetime.IsCurrent(Start, Now.UtcDateTime - Tolerance, Now, Tolerance));
        Assert.False(TokenLifetime.IsCurrent(Start, Now.UtcDateTime - Tolerance - TimeSpan.FromTicks(1), Now, Tolerance));
    }

    [Fact]
    public void A_token_that_starts_and_ends_at_the_same_instant_is_current_at_that_instant() =>
        Assert.True(TokenLifetime.IsCurrent(Now.UtcDateTime, Now.UtcDateTime, Now, TimeSpan.Zero));

    [Fact]
    public void The_lifetime_is_compared_in_utc_whatever_the_offset_of_now()
    {
        var inBrasilia = Now.ToOffset(TimeSpan.FromHours(-3));

        Assert.True(TokenLifetime.IsCurrent(Now.UtcDateTime, End, inBrasilia, TimeSpan.Zero));
        Assert.False(TokenLifetime.IsCurrent(Start, Now.UtcDateTime.AddTicks(-1), inBrasilia, TimeSpan.Zero));
    }
}
