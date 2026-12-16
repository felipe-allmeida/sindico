using Sindico.Common.Results;

namespace Sindico.Common.Security;

/// <summary>
///     Provides the errors returned by the permission checks.
/// </summary>
public static class SecurityErrors
{
    /// <summary>
    ///     The user of the session lacks the permission required by the endpoint.
    /// </summary>
    public static readonly Error Forbidden = new("auth.forbidden", "You do not have permission to do this.", ErrorKind.Forbidden);

    /// <summary>
    ///     The client made more attempts than the limit allows within the window.
    /// </summary>
    public static readonly Error TooManyAttempts = new("auth.too_many_attempts", "Too many attempts. Wait a few minutes and try again.", ErrorKind.TooManyRequests);
}
