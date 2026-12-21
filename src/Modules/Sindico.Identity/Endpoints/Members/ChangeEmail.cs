using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Identity.Domain;
using Sindico.Identity.Infrastructure;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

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
        Guid userId, ChangeEmailRequest request, MemberDesk desk, AppDbContext db, ClaimsPrincipal session, HttpContext http,
        CancellationToken ct)
    {
        // Holding the row makes a password link asked for at the same moment wait: it is seen and ended with the change,
        // or it no longer finds the person.
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        if (await db.Set<User>().Where(u => u.Id == userId).Select(u => u.Email).FirstOrDefaultAsync(ct) is { } current)
            await UserRows.HoldAsync(db, current, ct);
        if (await desk.ChangeEmailAsync(Actor.Of(session), userId, request.Email, ct) is { } error) return error.ToProblem(http);

        await transaction.CommitAsync(ct);
        return Results.NoContent();
    }
}
