using System.Security.Claims;
using Sindico.Building.Infrastructure;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Building.Endpoints.Polls;

public sealed class ClosePoll : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/building/polls/{id:guid}/close", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Closes a poll before its last day, which stops the votes and shows the final count.
    /// </summary>
    private static async Task<IResult> Handle(
        Guid id, PollDesk desk, TimeProvider clock, ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        var changed = await desk.ChangeAsync(id, (p, now) => p.Close(now), ct);
        return changed.IsSuccess
            ? Results.Ok(PollResponse.From(await desk.ViewAsync(changed.Value!, session.UserId(), ct), clock))
            : changed.Error!.ToProblem(http);
    }
}
