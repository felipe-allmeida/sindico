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

public sealed class GetMember : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/members/{userId:guid}", Handle).RequirePermission(Permissions.MembersRead).WithTags("Members");

    /// <summary>
    ///     Returns the record of one person of the condo and records that it was opened.
    /// </summary>
    /// <remarks>
    ///     A person who opens their own record leaves no entry in the access log.
    /// </remarks>
    private static async Task<IResult> Handle(Guid userId, AppDbContext db, IAccessLog log, HttpContext http, CancellationToken ct)
    {
        var member = await (
            from m in db.Set<Membership>()
            join u in db.Set<User>() on m.UserId equals u.Id
            where u.Id == userId
            select new { u.Id, u.Name, u.Email, m.Role, m.Phone }).FirstOrDefaultAsync(ct);
        if (member is null) return IdentityErrors.MemberNotFound.ToProblem(http);

        await log.RecordPersonAsync(AccessRecords.Member, member.Id, ListMembers.Fields, ct);
        return Results.Ok(new MemberResponse(member.Id, member.Name, member.Email, member.Role.ToString(), member.Phone));
    }
}
