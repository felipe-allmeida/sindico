using System.Security.Claims;
using Sindico.Building.Infrastructure;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Building.Endpoints.Polls;

public sealed record VoteInPollRequest(Guid OptionId);

public sealed class VoteInPoll : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/building/polls/{id:guid}/vote", Handle).RequirePermission(Permissions.BuildingRead).WithTags("Building");

    /// <summary>
    ///     Records the vote of the person of the session, replacing the previous one.
    /// </summary>
    private static async Task<IResult> Handle(
        Guid id, VoteInPollRequest request, PollDesk desk, TimeProvider clock, ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        var voted = await desk.VoteAsync(id, session.UserId(), request.OptionId, ct);
        return voted.IsSuccess
            ? Results.Ok(PollResponse.From(await desk.ViewAsync(voted.Value!, session.UserId(), ct), session, clock))
            : voted.Error!.ToProblem(http);
    }
}
