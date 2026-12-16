namespace Sindico.Identity.Contracts;

/// <summary>
///     Represents who Apple says a person is.
/// </summary>
/// <param name="Email">The e-mail of the Apple account.</param>
/// <param name="EmailVerified">Whether Apple confirmed that the person owns that e-mail.</param>
public sealed record AppleIdentity(string Email, bool EmailVerified);

/// <summary>
///     Checks the token Apple gives the site after a person signs in with an Apple account.
/// </summary>
public interface IAppleTokenValidator
{
    /// <summary>
    ///     Gets a value indicating whether sign-in with Apple is configured.
    /// </summary>
    bool IsConfigured { get; }

    /// <summary>
    ///     Returns who the token belongs to.
    /// </summary>
    /// <param name="idToken">The ID token issued by Apple to this application.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>
    ///     The identity, or <see langword="null" /> when the token is not valid, was issued to another application
    ///     or sign-in with Apple is not configured.
    /// </returns>
    Task<AppleIdentity?> ValidateAsync(string idToken, CancellationToken ct);
}

/// <summary>
///     Options of sign-in with Apple.
/// </summary>
public sealed class AppleOptions
{
    /// <summary>
    ///     Gets or sets the Services ID of this application at Apple.
    /// </summary>
    /// <remarks>
    ///     Public by design: the site sends it to every visitor. The flow uses only the ID token, so there is no
    ///     private key or client secret. Empty turns sign-in with Apple off.
    /// </remarks>
    public string ClientId { get; set; } = "";
}
