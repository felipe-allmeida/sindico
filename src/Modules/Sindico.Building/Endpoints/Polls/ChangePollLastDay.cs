using System.Security.Claims;
using Sindico.Building.Infrastructure;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Building.Endpoints.Polls;

public sealed record ChangePollLastDayRequest(DateOnly? LastDay);

public sealed class ChangePollLastDay : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/building/polls/{id:guid}/last-day", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Moves the last day of an open poll.
    /// </summary>
    private static async Task<IResult> Handle(
        Guid id, ChangePollLastDayRequest request, PollDesk desk, TimeProvider clock, ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        var changed = await desk.ChangeAsync(id, (p, now) => p.ChangeLastDay(request.LastDay ?? default, now), ct);
        return changed.IsSuccess
            ? Results.Ok(PollResponse.From(await desk.ViewAsync(changed.Value!, session.UserId(), ct), clock))
            : changed.Error!.ToProblem(http);
    }
}
