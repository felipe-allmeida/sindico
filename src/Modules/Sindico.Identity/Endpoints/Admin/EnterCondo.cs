using System.Security.Claims;
using Sindico.Common.Audit;
using Sindico.Common.Endpoints;
using Sindico.Common.Tenancy;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Identity.Endpoints.Auth;
using Sindico.Identity.Infrastructure;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Endpoints.Admin;

/// <summary>
///     Gives the administrator a session inside one condo, with the powers of its manager.
/// </summary>
public sealed class EnterCondo : IEndpoint
{
    /// <summary>
    ///     The resource name under which the entry is written to the access log of the condo.
    /// </summary>
    public const string LogResource = "condo";

    /// <summary>
    ///     The field name under which the entry is written to the access log of the condo.
    /// </summary>
    public const string LogField = "admin_entry";

    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/admin/condos/{id:guid}/enter", Handle).RequireAdmin().WithTags("Admin");

    /// <summary>
    ///     Issues a manager session for the condo and records the entry in the access log of that condo.
    /// </summary>
    /// <remarks>
    ///     The administrator gets no membership: the people list of the condo stays as the manager left it, and
    ///     the access log is where the condo sees that the administrator came in.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid id, ClaimsPrincipal user, AppDbContext db, ITokenIssuer tokens, TenantContext tenant, IAccessLog log,
        HttpContext http, CancellationToken ct)
    {
        if (!await db.Set<Condo>().AnyAsync(c => c.Id == id, ct))
            return IdentityErrors.CondoNotFound.ToProblem(http);

        tenant.Set(id);
        await log.RecordAsync(LogResource, id, [LogField], ct);

        var userId = Guid.Parse(user.FindFirstValue("sub")!);
        var (token, expiresAt) = tokens.Issue(userId, id, Role.Manager, signedInAt: tokens.SignedInAt(user), adminEntry: true);
        return Results.Ok(new SessionResponse(token, expiresAt, id, Role.Manager.ToString()));
    }
}
