using System.Security.Claims;
using Sindico.Building.Domain;
using Sindico.Building.Infrastructure;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Polls;

public sealed class ClosePoll : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/building/polls/{id:guid}/close", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Closes a poll before its last day, which stops the votes and shows the final count.
    /// </summary>
    private static async Task<IResult> Handle(
        Guid id, AppDbContext db, PollDesk desk, TimeProvider clock, ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        var poll = await db.Set<Poll>().FirstOrDefaultAsync(p => p.Id == id, ct);
        if (poll is null) return BuildingErrors.PollNotFound.ToProblem(http);
        if (poll.Close(clock.GetUtcNow()) is { } error) return error.ToProblem(http);

        await db.SaveChangesAsync(ct);
        return Results.Ok(PollResponse.From(await desk.ViewAsync(poll, session.UserId(), ct), session, clock));
    }
}
