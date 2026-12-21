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
public sealed record VerifyCodeRequest(string? Email, string? Code, Guid? CondoId, bool Remember = false, string? DeviceName = null);

public sealed class VerifyCode : IEndpoint
{
    /// <summary>
    ///     How many codes one client address may try, whatever the e-mails.
    /// </summary>
    public static readonly AttemptLimit PerAddress = new("verify-code:address", 30, TimeSpan.FromMinutes(15));

    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/auth/verify-code", Handle).AllowAnonymous().WithTags("Auth").LimitAttemptsByAddress(PerAddress);

    /// <summary>
    ///     Starts the session of a person who typed the code sent to their e-mail.
    /// </summary>
    /// <remarks>
    ///     A person of several condos is asked to choose one and sends the same code again with the choice, so the
    ///     code is only spent when the sign-in ends. Beyond <see cref="PerAddress" /> the attempt is refused with 429
    ///     before the code is looked at.
    /// </remarks>
    private static async Task<IResult> Handle(
        VerifyCodeRequest request, AppDbContext db, ITokenIssuer tokens, IOptions<AdminOptions> admins, TimeProvider clock,
        HttpContext http, CancellationToken ct)
    {
        if (!EmailAddress.LooksValid(request.Email))
            return IdentityErrors.InvalidCode.ToProblem(http);

        var address = EmailAddress.Normalize(request.Email!);
        var now = clock.GetUtcNow();

        var loginCode = await db.Set<LoginCode>()
            .Where(c => c.Email == address)
            .OrderByDescending(c => c.CreatedAt)
            .FirstOrDefaultAsync(ct);
        if (loginCode is null)
            return IdentityErrors.InvalidCode.ToProblem(http);

        var outcome = loginCode.TryConsume(request.Code, now);
        if (outcome != LoginCodeOutcome.Accepted)
        {
            await db.SaveChangesAsync(ct);
            return IdentityErrors.InvalidCode.ToProblem(http);
        }

        // The e-mail may have been corrected after the code was sent.
        var user = await db.Set<User>().FirstOrDefaultAsync(u => u.Email == address, ct);
        if (user is null) return IdentityErrors.InvalidCode.ToProblem(http);
        var remember = request.Remember ? new DeviceToRemember(request.DeviceName, now) : null;
        var (response, mustChoose) = await SessionStart.ForAsync(user, request.CondoId, db, tokens, admins.Value, http, ct, remember: remember);
        if (!mustChoose) await db.SaveChangesAsync(ct);
        return response;
    }
}
