using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Identity.Infrastructure;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Identity.Endpoints.Members;

public sealed record ChangeEmailRequest(string? Email);

public sealed class ChangeEmail : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/members/{userId:guid}/email", Handle).RequirePermission(Permissions.MembersManage).WithTags("Members");

    /// <summary>
    ///     Changes the e-mail a person of the condo of the session signs in with.
    /// </summary>
    /// <remarks>
    ///     An address another person already uses is refused. See <see cref="MemberDesk.ChangeEmailAsync" />.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid userId, ChangeEmailRequest request, MemberDesk desk, ClaimsPrincipal session, HttpContext http, CancellationToken ct) =>
        await desk.ChangeEmailAsync(Actor.Of(session), userId, request.Email, ct) is { } error ? error.ToProblem(http) : Results.NoContent();
}
