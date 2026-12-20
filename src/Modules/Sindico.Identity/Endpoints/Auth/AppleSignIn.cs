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

public sealed record AppleSignInRequest(string? IdToken, Guid? CondoId);

public sealed class AppleSignIn : IEndpoint
{
    private const string RelayDomain = "@privaterelay.appleid.com";

    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/auth/apple", Handle).AllowAnonymous().WithTags("Auth");

    /// <summary>
    ///     Starts the session of a person who signed in with an Apple account.
    /// </summary>
    /// <remarks>
    ///     Apple proves the e-mail; it gives access to nothing by itself. The person must already be a member of a
    ///     condo, added by the manager: nobody is created by signing in, and the session is never the
    ///     administrator's. An account whose e-mail Apple did not confirm, or that Apple hid behind a relay
    ///     address, is refused.
    ///     An e-mail that folding would change, such as a full-width letter, is refused as an invalid token: mail
    ///     servers do not fold, so it proves another mailbox (see <see cref="EmailAddress.IsFolded" />).
    /// </remarks>
    private static async Task<IResult> Handle(
        AppleSignInRequest request, IAppleTokenValidator apple, AppDbContext db, ITokenIssuer tokens, IOptions<AdminOptions> admins,
        HttpContext http, CancellationToken ct)
    {
        if (!apple.IsConfigured) return IdentityErrors.AppleUnavailable.ToProblem(http);
        if (string.IsNullOrWhiteSpace(request.IdToken)) return IdentityErrors.InvalidAppleToken.ToProblem(http);

        var identity = await apple.ValidateAsync(request.IdToken, ct);
        if (identity is null || !EmailAddress.LooksValid(identity.Email) || !EmailAddress.IsFolded(identity.Email))
            return IdentityErrors.InvalidAppleToken.ToProblem(http);
        if (!identity.EmailVerified) return IdentityErrors.AppleEmailUnverified.ToProblem(http);

        var address = EmailAddress.Normalize(identity.Email);
        if (address.EndsWith(RelayDomain, StringComparison.Ordinal)) return IdentityErrors.ApplePrivateEmail.ToProblem(http);

        var user = await db.Set<User>().FirstOrDefaultAsync(u => u.Email == address, ct);
        if (user is null) return IdentityErrors.NoCondo.ToProblem(http);

        return (await SessionStart.ForAsync(user, request.CondoId, db, tokens, admins.Value, http, ct, allowAdmin: false)).Response;
    }
}
