using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Tenancy;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Endpoints.Auth;

/// <summary>
///     Represents the request of a remembered device for a new session.
/// </summary>
/// <param name="CondoId">The condo where the device was remembered.</param>
/// <param name="Token">The renewal token the device received on the sign-in.</param>
public sealed record RenewSessionRequest(Guid? CondoId, string? Token);

public sealed class RenewSession : IEndpoint
{
    /// <summary>
    ///     How many renewals one client address may try, whatever the devices.
    /// </summary>
    public static readonly AttemptLimit PerAddress = new("renew:address", 30, TimeSpan.FromMinutes(15));

    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/auth/renew", Handle).AllowAnonymous().WithTags("Auth").LimitAttemptsByAddress(PerAddress);

    /// <summary>
    ///     Gives a remembered device a new session in the condo where it was remembered, without a code.
    /// </summary>
    /// <remarks>
    ///     The condo of the request is set from the body before anything is read, so the condo filter stays on and a
    ///     token only finds its device in the condo where it was given. The session has the usual lifetime and the role
    ///     the person has now; the device keeps its end, so renewing never makes it last longer. A device that was
    ///     ended, ran out of time, belongs to someone who left the condo or changed e-mail, or was remembered before the
    ///     person set their current password renews nothing, and every refusal answers the same. Beyond <see cref="PerAddress" /> the attempt is refused with 429 before the token
    ///     is looked at.
    /// </remarks>
    private static async Task<IResult> Handle(
        RenewSessionRequest request, AppDbContext db, TenantContext tenant, ITokenIssuer tokens, TimeProvider clock,
        HttpContext http, CancellationToken ct)
    {
        if (request.CondoId is not { } condoId || condoId == Guid.Empty || string.IsNullOrWhiteSpace(request.Token))
            return IdentityErrors.DeviceNotRemembered.ToProblem(http);

        tenant.Set(condoId);
        var now = clock.GetUtcNow();
        var hash = RememberedDevice.Hash(request.Token);
        var device = await db.Set<RememberedDevice>().FirstOrDefaultAsync(d => d.TokenHash == hash, ct);
        if (device is null || !device.IsActive(now)) return IdentityErrors.DeviceNotRemembered.ToProblem(http);

        var person = await db.Set<User>().Where(u => u.Id == device.UserId).Select(u => new { u.Email }).FirstOrDefaultAsync(ct);
        var membership = await db.Set<Membership>().FirstOrDefaultAsync(m => m.UserId == device.UserId, ct);
        var passwordSetAt = await db.Set<PasswordCredential>()
            .Where(c => c.UserId == device.UserId).Select(c => (DateTimeOffset?)c.SetAt).FirstOrDefaultAsync(ct);
        if (person is null || membership is null) device.End(now);
        var renewed = person is not null && membership is not null && device.TryRenew(person.Email, passwordSetAt, now);
        await db.SaveChangesAsync(ct);
        if (!renewed) return IdentityErrors.DeviceNotRemembered.ToProblem(http);

        var (token, expiresAt) = tokens.Issue(device.UserId, condoId, membership!.Role);
        return Results.Ok(new SessionResponse(token, expiresAt, condoId, membership.Role.ToString()));
    }
}
