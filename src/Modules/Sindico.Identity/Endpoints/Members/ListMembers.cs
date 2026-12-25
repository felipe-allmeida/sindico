using Sindico.Common.Audit;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Endpoints.Members;

/// <summary>
///     Represents a person of the condo of the session.
/// </summary>
public sealed record MemberResponse(Guid UserId, string Name, string Email, string Role, string? Phone);

public sealed class ListMembers : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/members", Handle).RequirePermission(Permissions.MembersRead).WithTags("Members");

    /// <summary>
    ///     The fields of each person that the list carries, as written to the access log.
    /// </summary>
    public static readonly IReadOnlyCollection<string> Fields = [AccessRecords.Name, AccessRecords.Email, AccessRecords.Phone];

    /// <summary>
    ///     Lists the people of the condo with their contacts and records the read once for the whole list.
    /// </summary>
    private static async Task<IResult> Handle(AppDbContext db, IAccessLog log, CancellationToken ct)
    {
        var members = await (
            from m in db.Set<Membership>()
            join u in db.Set<User>() on m.UserId equals u.Id
            orderby u.Name, u.Id
            select new { u.Id, u.Name, u.Email, m.Role, m.Phone }).ToListAsync(ct);

        await log.RecordListAsync(AccessRecords.MemberList, members.Select(m => m.Id), Fields, ct);
        return Results.Ok(members.Select(m => new MemberResponse(m.Id, m.Name, m.Email, m.Role.ToString(), m.Phone)));
    }
}
