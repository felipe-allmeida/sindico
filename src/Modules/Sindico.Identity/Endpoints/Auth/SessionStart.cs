using Sindico.Common.Endpoints;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Endpoints.Auth;

/// <summary>
///     Represents the session given to a person who proved who they are.
/// </summary>
/// <param name="CondoId">The condo of the session, or <see langword="null" /> for an administrator.</param>
public sealed record SessionResponse(string Token, DateTimeOffset ExpiresAt, Guid? CondoId, string Role);

/// <summary>
///     Starts the session of a person whose e-mail was already proven, by a code or by Google.
/// </summary>
internal static class SessionStart
{
    /// <summary>
    ///     Returns the session of the person in the condo asked for, or in the only one they belong to.
    /// </summary>
    /// <remarks>
    ///     An administrator who did not ask for a condo gets the session that belongs to none. The condo filter is
    ///     switched off here, and only here, because there is no session yet and this is where the condo of the
    ///     person is found out.
    /// </remarks>
    /// <param name="address">The normalized e-mail of the person.</param>
    public static async Task<IResult> ForAsync(
        User user, string address, Guid? condoId, AppDbContext db, ITokenIssuer tokens, AdminOptions admins, HttpContext http,
        CancellationToken ct)
    {
        if (condoId is null && admins.Includes(address))
        {
            var admin = tokens.IssueAdmin(user.Id, address);
            return Results.Ok(new SessionResponse(admin.Token, admin.ExpiresAt, null, AdminOptions.RoleName));
        }

        var memberships = await db.Set<Membership>().IgnoreQueryFilters()
            .Where(m => m.UserId == user.Id)
            .ToListAsync(ct);

        if (memberships.Count == 0)
            return IdentityErrors.NoCondo.ToProblem(http);

        var membership = condoId is { } wanted
            ? memberships.FirstOrDefault(m => m.CondoId == wanted)
            : memberships.Count == 1 ? memberships[0] : null;

        if (membership is null)
            return (condoId is null ? IdentityErrors.CondoRequired : IdentityErrors.NoCondo).ToProblem(http);

        var (token, expiresAt) = tokens.Issue(user.Id, membership.CondoId, membership.Role);
        return Results.Ok(new SessionResponse(token, expiresAt, membership.CondoId, membership.Role.ToString()));
    }
}
