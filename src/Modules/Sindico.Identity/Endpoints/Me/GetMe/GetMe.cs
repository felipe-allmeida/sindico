using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Endpoints.Me.GetMe;

public sealed record MeResponse(
    string UserId, string Name, string CondoId, string CondoName, string Role, IReadOnlyList<string> Permissions);

public sealed class GetMe : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/me", Handle).RequireAuthorization().WithTags("Me");

    /// <summary>
    ///     Returns the user of the current session.
    /// </summary>
    /// <remarks>
    ///     Name and condo name come from the database; role and permissions come from the session token.
    /// </remarks>
    private static async Task<IResult> Handle(ClaimsPrincipal user, AppDbContext db, CancellationToken ct)
    {
        var userId = user.FindFirstValue("sub") ?? "";
        var condoId = user.FindFirstValue(IdentityClaims.CondoId) ?? "";

        var name = Guid.TryParse(userId, out var uid)
            ? await db.Set<User>().Where(u => u.Id == uid).Select(u => u.Name).FirstOrDefaultAsync(ct)
            : null;
        var condoName = Guid.TryParse(condoId, out var cid)
            ? await db.Set<Condo>().Where(c => c.Id == cid).Select(c => c.Name).FirstOrDefaultAsync(ct)
            : null;

        return Results.Ok(new MeResponse(
            userId, name ?? "", condoId, condoName ?? "",
            user.FindFirstValue(IdentityClaims.Role) ?? "",
            user.FindAll(Permissions.ClaimType).Select(c => c.Value).Order(StringComparer.Ordinal).ToList()));
    }
}
