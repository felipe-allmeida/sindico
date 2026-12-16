using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Tenancy;
using Sindico.Identity.Domain;
using Sindico.Identity.Infrastructure;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Endpoints.Members;

/// <summary>
///     Represents a person of the condo of the session.
/// </summary>
/// <param name="InOtherCondos">Whether the person also belongs to another condo, which refuses their access link.</param>
public sealed record MemberResponse(Guid UserId, string Name, string Email, string Role, string? Phone, bool InOtherCondos);

public sealed class ListMembers : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/members", Handle).RequirePermission(Permissions.MembersRead).WithTags("Members");

    private static async Task<IResult> Handle(AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var members = await (
            from m in db.Set<Membership>()
            join u in db.Set<User>() on m.UserId equals u.Id
            orderby u.Name, u.Id
            select new { u.Id, u.Name, u.Email, m.Role, m.Phone }).ToListAsync(ct);
        var elsewhere = await MembershipSpread.InOtherCondosAsync([.. members.Select(m => m.Id)], tenant.CondoId!.Value, db, ct);

        return Results.Ok(members.Select(m => new MemberResponse(m.Id, m.Name, m.Email, m.Role.ToString(), m.Phone, elsewhere.Contains(m.Id))));
    }
}
