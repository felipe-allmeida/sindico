using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Identity.Endpoints.Auth;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Endpoints.Me;

/// <summary>
///     Represents the user of the current session.
/// </summary>
/// <param name="Phone">
///     The phone that recognizes the person on WhatsApp in the condo of the session, as digits with the country code,
///     or <see langword="null" />.
/// </param>
/// <param name="Condos">
///     Every condo the person belongs to. The condo of the session is not among them when an administrator entered it.
/// </param>
/// <param name="HasPassword">Whether the person has a password to sign in with.</param>
public sealed record MeResponse(
    string UserId, string Name, string CondoId, string CondoName, string Role, IReadOnlyList<string> Permissions,
    string Email, string? Phone, IReadOnlyList<CondoOfPerson> Condos, bool HasPassword);

public sealed class GetMe : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/me", Handle).RequireAuthorization().WithTags("Me");

    /// <summary>
    ///     Returns the user of the current session.
    /// </summary>
    /// <remarks>
    ///     Name, e-mail, phone and condo name come from the database; role and permissions come from the session
    ///     token. The phone is the one of the condo of the session.
    /// </remarks>
    private static async Task<IResult> Handle(ClaimsPrincipal user, AppDbContext db, CancellationToken ct)
    {
        var userId = user.FindFirstValue("sub") ?? "";
        var condoId = user.FindFirstValue(IdentityClaims.CondoId) ?? "";

        var person = Guid.TryParse(userId, out var uid)
            ? await db.Set<User>().Where(u => u.Id == uid).Select(u => new { u.Name, u.Email }).FirstOrDefaultAsync(ct)
            : null;
        var phone = person is null
            ? null
            : await db.Set<Membership>().Where(m => m.UserId == uid).Select(m => m.Phone).FirstOrDefaultAsync(ct);
        var condoName = Guid.TryParse(condoId, out var cid)
            ? await db.Set<Condo>().Where(c => c.Id == cid).Select(c => c.Name).FirstOrDefaultAsync(ct)
            : null;

        var hasPassword = person is not null && await db.Set<PasswordCredential>().AnyAsync(c => c.UserId == uid && c.Hash != "", ct);

        return Results.Ok(new MeResponse(
            userId, person?.Name ?? "", condoId, condoName ?? "",
            user.FindFirstValue(IdentityClaims.Role) ?? "",
            user.FindAll(Permissions.ClaimType).Select(c => c.Value).Order(StringComparer.Ordinal).ToList(),
            person?.Email ?? "", phone, await SessionStart.CondosOfAsync(uid, db, ct), hasPassword));
    }
}
