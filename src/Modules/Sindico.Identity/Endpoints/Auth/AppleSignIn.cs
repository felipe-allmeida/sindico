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
public sealed record AppleSignInRequest(string? IdToken, Guid? CondoId, bool Remember = false, string? DeviceName = null);

public sealed class AppleSignIn : IEndpoint
{
    private const string RelayDomain = "@privaterelay.appleid.com";

    /// <summary>
    ///     How many Apple sign-ins one client address may try.
    /// </summary>
    public static readonly AttemptLimit PerAddress = new("apple:address", 30, TimeSpan.FromMinutes(15));

    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/auth/apple", Handle).AllowAnonymous().WithTags("Auth").LimitAttemptsByAddress(PerAddress);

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
    ///     Beyond <see cref="PerAddress" /> the attempt is refused with 429 before anything is checked.
    /// </remarks>
    private static async Task<IResult> Handle(
        AppleSignInRequest request, IAppleTokenValidator apple, AppDbContext db, ITokenIssuer tokens, IOptions<AdminOptions> admins,
        TimeProvider clock, HttpContext http, CancellationToken ct)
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

        var remember = request.Remember ? new DeviceToRemember(request.DeviceName, clock.GetUtcNow()) : null;
        return (await SessionStart.ForAsync(user, request.CondoId, db, tokens, admins.Value, http, ct, allowAdmin: false, remember)).Response;
    }
}
