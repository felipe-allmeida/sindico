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

public sealed class GetPollTurnout : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/building/polls/{id:guid}/turnout", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Returns which units or people voted and which did not, only as identifiers and without any choice.
    /// </summary>
    private static async Task<IResult> Handle(Guid id, AppDbContext db, PollDesk desk, HttpContext http, CancellationToken ct)
    {
        var poll = await db.Set<Poll>().AsNoTracking().FirstOrDefaultAsync(p => p.Id == id, ct);
        return poll is null ? BuildingErrors.PollNotFound.ToProblem(http) : Results.Ok(await desk.TurnoutAsync(poll, ct));
    }
}
