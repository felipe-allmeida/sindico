using Sindico.Common.Email;
using Sindico.Common.Endpoints;
using Sindico.Common.Site;
using Sindico.Identity.Contracts;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Options;

namespace Sindico.Identity.Endpoints.Auth;

/// <summary>
///     Represents the ways of signing in that this server offers.
/// </summary>
/// <param name="GoogleClientId">The client ID the site gives to Google, or <see langword="null" /> when that way is off.</param>
/// <param name="EmailCode">Whether a code can be sent by e-mail.</param>
/// <param name="AppleClientId">The Services ID the site gives to Apple, or <see langword="null" /> when that way is off.</param>
/// <param name="FacebookAppId">The app ID the site gives to Facebook, or <see langword="null" /> when that way is off.</param>
/// <param name="PasswordLink">Whether a link to create or change the password can be sent by e-mail.</param>
public sealed record SignInOptionsResponse(
    string? GoogleClientId, bool EmailCode, string? AppleClientId, string? FacebookAppId, bool PasswordLink);

public sealed class GetSignInOptions : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/auth/options", Handle).AllowAnonymous().WithTags("Auth");

    /// <summary>
    ///     Returns the ways of signing in that are configured on this server.
    /// </summary>
    /// <remarks>
    ///     Open to anyone, because the sign-in screen asks before there is a session. The Google client ID is public
    ///     by design, and so are the Apple Services ID and the Facebook app ID. Answering from the server lets the same
    ///     site image run in any environment. The password link needs, besides e-mail, the absolute address of the site
    ///     to put in the link, checked as <see cref="RequestPasswordLink" /> checks it.
    /// </remarks>
    private static IResult Handle(
        IGoogleTokenValidator google, IOptions<GoogleOptions> googleOptions, IAppleTokenValidator apple, IOptions<AppleOptions> appleOptions,
        IFacebookTokenValidator facebook, IOptions<FacebookOptions> facebookOptions, IEmailSender email, IOptions<SiteOptions> site) =>
        Results.Ok(new SignInOptionsResponse(
            google.IsConfigured ? googleOptions.Value.ClientId.Trim() : null, email.IsConfigured,
            apple.IsConfigured ? appleOptions.Value.ClientId.Trim() : null,
            facebook.IsConfigured ? facebookOptions.Value.AppId.Trim() : null,
            email.IsConfigured && RequestPasswordLink.IsSiteAddress(site.Value.BaseUrl)));
}
