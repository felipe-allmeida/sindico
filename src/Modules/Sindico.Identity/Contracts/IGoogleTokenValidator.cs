namespace Sindico.Identity.Contracts;

/// <summary>
///     Represents who Google says a person is.
/// </summary>
/// <param name="Email">The e-mail of the Google account.</param>
/// <param name="EmailVerified">Whether Google confirmed that the person owns that e-mail.</param>
public sealed record GoogleIdentity(string Email, bool EmailVerified);

/// <summary>
///     Checks the token Google gives the site after a person signs in with a Google account.
/// </summary>
public interface IGoogleTokenValidator
{
    /// <summary>
    ///     Gets a value indicating whether sign-in with Google is configured.
    /// </summary>
    bool IsConfigured { get; }

    /// <summary>
    ///     Returns who the token belongs to.
    /// </summary>
    /// <param name="idToken">The ID token issued by Google to this application.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>
    ///     The identity, or <see langword="null" /> when the token is not valid, was issued to another application
    ///     or sign-in with Google is not configured.
    /// </returns>
    Task<GoogleIdentity?> ValidateAsync(string idToken, CancellationToken ct);
}

/// <summary>
///     Options of sign-in with Google.
/// </summary>
public sealed class GoogleOptions
{
    /// <summary>
    ///     Gets or sets the OAuth client ID of this application at Google.
    /// </summary>
    /// <remarks>
    ///     Public by design: the site sends it to every visitor. The flow uses only the ID token, so there is no
    ///     client secret. Empty turns sign-in with Google off.
    /// </remarks>
    public string ClientId { get; set; } = "";
}
