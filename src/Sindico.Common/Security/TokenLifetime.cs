namespace Sindico.Common.Security;

/// <summary>
///     Decides whether a session token is within its lifetime, by the server clock.
/// </summary>
/// <remarks>
///     The token library compares the lifetime with the machine clock; this check uses the <see cref="TimeProvider" />
///     that issued the token instead. A token without an expiry is never current, and the tolerance applies to both
///     ends.
/// </remarks>
public static class TokenLifetime
{
    /// <summary>
    ///     Returns whether a token that starts at <paramref name="notBefore" /> and ends at <paramref name="expires" />
    ///     is current at <paramref name="now" />.
    /// </summary>
    /// <param name="notBefore">The instant from which the token holds, in UTC, if the token has one.</param>
    /// <param name="expires">The instant at which the token stops holding, in UTC, if the token has one.</param>
    /// <param name="now">The current instant, by the server clock.</param>
    /// <param name="tolerance">How far the clocks of the issuer and of the server may differ.</param>
    /// <returns><see langword="true" /> when the token is current.</returns>
    public static bool IsCurrent(DateTime? notBefore, DateTime? expires, DateTimeOffset now, TimeSpan tolerance)
    {
        if (expires is not { } end) return false;
        var at = now.UtcDateTime;
        var start = notBefore ?? DateTime.MinValue;
        return start <= end && start <= at + tolerance && end >= at - tolerance;
    }
}
