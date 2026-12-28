namespace Sindico.Common.Site;

/// <summary>
///     Options about where the site is served.
/// </summary>
public sealed class SiteOptions
{
    /// <summary>
    ///     Gets or sets the address the site is served at, for example <c>https://sindico.example/app/</c>.
    /// </summary>
    /// <remarks>
    ///     Read to build the links in e-mails. Comes from <c>Site:BaseUrl</c>.
    /// </remarks>
    public string BaseUrl { get; set; } = "";

    /// <summary>
    ///     Returns the address of a screen of the site, or an empty text when the address of the site is not set.
    /// </summary>
    /// <param name="screen">The path of the screen inside the site, such as <c>notices</c>.</param>
    public string AddressOf(string screen) =>
        Uri.TryCreate(BaseUrl, UriKind.Absolute, out var uri) && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps)
            ? $"{BaseUrl.TrimEnd('/')}/{screen.TrimStart('/')}"
            : "";
}
