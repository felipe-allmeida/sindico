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

/// <param name="Remember">Whether to remember the device of the sign-in for <see cref="RememberedDevice.Lifetime" />.</param>
/// <param name="DeviceName">How the site describes the device to remember.</param>
public sealed record VerifyCodeRequest(string? Email, string? Code, Guid? CondoId, bool Remember = false, string? DeviceName = null);

public sealed class VerifyCode : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/auth/verify-code", Handle).AllowAnonymous().WithTags("Auth");

    /// <summary>
    ///     Starts the session of a person who typed the code sent to their e-mail.
    /// </summary>
    /// <remarks>
    ///     A person of several condos is asked to choose one and sends the same code again with the choice, so the
    ///     code is only spent when the sign-in ends.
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

        var user = await db.Set<User>().FirstAsync(u => u.Email == address, ct);
        var remember = request.Remember ? new DeviceToRemember(request.DeviceName, now) : null;
        var (response, mustChoose) = await SessionStart.ForAsync(user, address, request.CondoId, db, tokens, admins.Value, http, ct, remember);
        if (!mustChoose) await db.SaveChangesAsync(ct);
        return response;
    }
}
