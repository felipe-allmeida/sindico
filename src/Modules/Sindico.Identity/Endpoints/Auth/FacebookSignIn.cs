using Sindico.Common.Endpoints;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Sindico.Identity.Endpoints.Auth;

public sealed record FacebookSignInRequest(string? AccessToken, Guid? CondoId);

public sealed class FacebookSignIn : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/auth/facebook", Handle).AllowAnonymous().WithTags("Auth");

    /// <summary>
    ///     Starts the session of a person who signed in with a Facebook account.
    /// </summary>
    /// <remarks>
    ///     Facebook proves the e-mail; it gives access to nothing by itself. The person must already be a member of
    ///     a condo, added by the manager: nobody is created by signing in, and the session is never the
    ///     administrator's. An account with no e-mail is refused.
    ///     An e-mail that folding would change, such as a full-width letter, is refused as an invalid token: mail
    ///     servers do not fold, so it proves another mailbox (see <see cref="EmailAddress.IsFolded" />).
    /// </remarks>
    private static async Task<IResult> Handle(
        FacebookSignInRequest request, IFacebookTokenValidator facebook, AppDbContext db, ITokenIssuer tokens, IOptions<AdminOptions> admins,
        HttpContext http, CancellationToken ct)
    {
        if (!facebook.IsConfigured) return IdentityErrors.FacebookUnavailable.ToProblem(http);
        if (string.IsNullOrWhiteSpace(request.AccessToken)) return IdentityErrors.InvalidFacebookToken.ToProblem(http);

        var identity = await facebook.ValidateAsync(request.AccessToken, ct);
        if (identity is null) return IdentityErrors.InvalidFacebookToken.ToProblem(http);
        if (string.IsNullOrWhiteSpace(identity.Email)) return IdentityErrors.FacebookNoEmail.ToProblem(http);
        if (!EmailAddress.LooksValid(identity.Email) || !EmailAddress.IsFolded(identity.Email))
            return IdentityErrors.InvalidFacebookToken.ToProblem(http);

        var address = EmailAddress.Normalize(identity.Email);
        var user = await db.Set<User>().FirstOrDefaultAsync(u => u.Email == address, ct);
        if (user is null) return IdentityErrors.NoCondo.ToProblem(http);

        return (await SessionStart.ForAsync(user, request.CondoId, db, tokens, admins.Value, http, ct, allowAdmin: false)).Response;
    }
}
