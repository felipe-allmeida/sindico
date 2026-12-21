using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Identity.Infrastructure;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Identity.Endpoints.Members;

public sealed class RemoveMember : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapDelete("/members/{userId:guid}", Handle).RequirePermission(Permissions.MembersManage).WithTags("Members");

    /// <summary>
    ///     Takes a person out of the condo of the session, with the links to its units.
    /// </summary>
    /// <remarks>
    ///     The requests, bookings and change log of the person are kept. See <see cref="MemberDesk.RemoveAsync" />.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid userId, MemberDesk desk, ClaimsPrincipal session, HttpContext http, CancellationToken ct) =>
        await desk.RemoveAsync(Actor.Of(session), userId, ct) is { } error ? error.ToProblem(http) : Results.NoContent();
}
