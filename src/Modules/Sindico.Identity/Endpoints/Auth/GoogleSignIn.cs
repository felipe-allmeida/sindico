using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Sindico.Identity.Endpoints.Auth;

/// <param name="Remember">Whether to remember the device of the sign-in for <see cref="RememberedDevice.Lifetime" />.</param>
/// <param name="DeviceName">How the site describes the device to remember.</param>
public sealed record GoogleSignInRequest(string? IdToken, Guid? CondoId, bool Remember = false, string? DeviceName = null);

public sealed class GoogleSignIn : IEndpoint
{
    /// <summary>
    ///     How many Google sign-ins one client address may try.
    /// </summary>
    public static readonly AttemptLimit PerAddress = new("google:address", 30, TimeSpan.FromMinutes(15));

    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/auth/google", Handle).AllowAnonymous().WithTags("Auth").LimitAttemptsByAddress(PerAddress);

    /// <summary>
    ///     Starts the session of a person who signed in with a Google account.
    /// </summary>
    /// <remarks>
    ///     Google proves the e-mail; it gives access to nothing by itself. The person must already be a member of a
    ///     condo, added by the manager, or be named as administrator in the configuration: nobody is created by
    ///     signing in, except the administrator on the first time. An account whose e-mail Google did not confirm
    ///     is refused.
    ///     An e-mail that folding would change, such as a full-width letter, is refused as an invalid token: mail
    ///     servers do not fold, so it proves another mailbox (see <see cref="EmailAddress.IsFolded" />).
    /// </remarks>
    private static async Task<IResult> Handle(
        GoogleSignInRequest request, IGoogleTokenValidator google, AppDbContext db, ITokenIssuer tokens, IOptions<AdminOptions> admins,
        TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        if (!google.IsConfigured) return IdentityErrors.GoogleUnavailable.ToProblem(http);
        if (string.IsNullOrWhiteSpace(request.IdToken)) return IdentityErrors.InvalidGoogleToken.ToProblem(http);

        var identity = await google.ValidateAsync(request.IdToken, ct);
        if (identity is null || !EmailAddress.LooksValid(identity.Email) || !EmailAddress.IsFolded(identity.Email))
            return IdentityErrors.InvalidGoogleToken.ToProblem(http);
        if (!identity.EmailVerified) return IdentityErrors.GoogleEmailUnverified.ToProblem(http);

        var address = EmailAddress.Normalize(identity.Email);
        var user = await db.Set<User>().FirstOrDefaultAsync(u => u.Email == address, ct);
        if (user is null)
        {
            if (!admins.Value.Includes(address)) return IdentityErrors.NoCondo.ToProblem(http);
            // An administrator is named in the configuration, so the first sign-in creates the user.
            user = new User(address, address[..address.IndexOf('@')], clock.GetUtcNow());
            db.Add(user);
            await db.SaveChangesAsync(ct);
        }

        var remember = request.Remember ? new DeviceToRemember(request.DeviceName, clock.GetUtcNow()) : null;
        return (await SessionStart.ForAsync(user, request.CondoId, db, tokens, admins.Value, http, ct, remember: remember)).Response;
    }
}
