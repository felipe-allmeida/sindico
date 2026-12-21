namespace Sindico.Identity.Contracts;

/// <summary>
///     Represents who Facebook says a person is.
/// </summary>
/// <param name="Email">The e-mail of the Facebook account, or <see langword="null" /> when the account has none.</param>
public sealed record FacebookIdentity(string? Email);

/// <summary>
///     Checks the access token Facebook gives the site after a person signs in with a Facebook account.
/// </summary>
public interface IFacebookTokenValidator
{
    /// <summary>
    ///     Gets a value indicating whether sign-in with Facebook is configured.
    /// </summary>
    bool IsConfigured { get; }

    /// <summary>
    ///     Returns who the token belongs to.
    /// </summary>
    /// <param name="accessToken">The access token issued by Facebook to this application.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>
    ///     The identity, or <see langword="null" /> when the token is not valid, was issued to another application
    ///     or sign-in with Facebook is not configured.
    /// </returns>
    Task<FacebookIdentity?> ValidateAsync(string accessToken, CancellationToken ct);
}

/// <summary>
///     Options of sign-in with Facebook.
/// </summary>
public sealed class FacebookOptions
{
    /// <summary>
    ///     Gets or sets the ID of this application at Facebook.
    /// </summary>
    /// <remarks>
    ///     Public by design: the site sends it to every visitor. Sign-in with Facebook is on only when the app
    ///     secret is set too.
    /// </remarks>
    public string AppId { get; set; } = "";

    /// <summary>
    ///     Gets or sets the secret of this application at Facebook.
    /// </summary>
    /// <remarks>
    ///     A secret: it comes from configuration, never from the repository, goes only in the query string of the
    ///     token check at Facebook and is never logged or sent to the site.
    /// </remarks>
    public string AppSecret { get; set; } = "";
}
