using Sindico.Common.Email;
using Sindico.Common.Endpoints;
using Sindico.Identity.Contracts;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Options;

namespace Sindico.Identity.Endpoints.Auth.GetSignInOptions;

/// <summary>
///     Represents the ways of signing in that this server offers.
/// </summary>
/// <param name="GoogleClientId">The client ID the site gives to Google, or <see langword="null" /> when that way is off.</param>
/// <param name="EmailCode">Whether a code can be sent by e-mail.</param>
public sealed record SignInOptionsResponse(string? GoogleClientId, bool EmailCode);

public sealed class GetSignInOptions : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/auth/options", Handle).AllowAnonymous().WithTags("Auth");

    /// <summary>
    ///     Returns the ways of signing in that are configured on this server.
    /// </summary>
    /// <remarks>
    ///     Open to anyone, because the sign-in screen asks before there is a session. The Google client ID is public
    ///     by design. Answering from the server lets the same site image run in any environment.
    /// </remarks>
    private static IResult Handle(IGoogleTokenValidator google, IOptions<GoogleOptions> options, IEmailSender email) =>
        Results.Ok(new SignInOptionsResponse(google.IsConfigured ? options.Value.ClientId.Trim() : null, email.IsConfigured));
}
