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
}
