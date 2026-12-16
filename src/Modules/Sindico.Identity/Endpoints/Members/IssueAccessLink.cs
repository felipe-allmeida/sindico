using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Tenancy;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Identity.Infrastructure;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Sindico.Identity.Endpoints.Members;

/// <summary>
///     Represents an access link just issued: the token that goes in the address, and when it stops working.
/// </summary>
public sealed record AccessLinkResponse(string Token, DateTimeOffset ExpiresAt);

public sealed class IssueAccessLink : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/members/{userId:guid}/access-link", Handle).RequirePermission(Permissions.MembersManage).WithTags("Members");

    /// <summary>
    ///     Issues the access link of a person of the condo of the session, where the person creates their password.
    /// </summary>
    /// <remarks>
    ///     Only who could give the person's role issues their link, so the staff never gets into the account of the
    ///     manager. Nobody issues their own link, an administrator e-mail never gets one, and neither does a person who
    ///     also belongs to another condo, whose password would open that condo too. A new link revokes the older ones
    ///     that were not used.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid userId, AppDbContext db, ITenantContext tenant, IOptions<AdminOptions> admins, TimeProvider clock,
        ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        var target = await (
            from m in db.Set<Membership>()
            join u in db.Set<User>() on m.UserId equals u.Id
            where m.UserId == userId
            select new { m.Role, u.Email }).FirstOrDefaultAsync(ct);
        if (target is null) return IdentityErrors.MemberNotFound.ToProblem(http);

        var actorRole = Enum.Parse<Role>(session.FindFirstValue(IdentityClaims.Role)!);
        if (!RolePermissions.CanGrant(actorRole, target.Role)
            || userId.ToString() == session.FindFirstValue("sub")
            || admins.Value.Includes(target.Email))
            return IdentityErrors.LinkNotAllowed.ToProblem(http);

        var condoId = tenant.CondoId!.Value;
        if ((await MembershipSpread.InOtherCondosAsync([userId], condoId, db, ct)).Count > 0)
            return IdentityErrors.LinkOtherCondo.ToProblem(http);

        var now = clock.GetUtcNow();
        var older = await db.Set<AccessLink>().Where(l => l.UserId == userId && l.UsedAt == null && l.RevokedAt == null).ToListAsync(ct);
        foreach (var link in older) link.Revoke(now);

        var (issued, token) = AccessLink.Issue(userId, condoId, now);
        db.Add(issued);
        await db.SaveChangesAsync(ct);
        return Results.Ok(new AccessLinkResponse(token, issued.ExpiresAt));
    }
}
