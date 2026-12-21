using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Results;
using Sindico.Common.Security;
using Sindico.Identity.Domain;
using Sindico.Identity.Infrastructure;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Identity.Endpoints.Members;

public sealed record ChangeRoleRequest(string? Role);

public sealed class ChangeRole : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/members/{userId:guid}/role", Handle).RequirePermission(Permissions.MembersManage).WithTags("Members");

    /// <summary>
    ///     Gives a person of the condo of the session another role.
    /// </summary>
    /// <remarks>
    ///     Follows <see cref="MembershipRules.ChangeRole" />: only the manager gives the roles of staff and manager,
    ///     and the condo is never left without a manager.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid userId, ChangeRoleRequest request, MemberDesk desk, ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        if (!EnumName.TryParse<Role>(request.Role, out var role)) return IdentityErrors.InvalidRole.ToProblem(http);
        return await desk.ChangeRoleAsync(Actor.Of(session), userId, role, ct) is { } error ? error.ToProblem(http) : Results.NoContent();
    }
}
