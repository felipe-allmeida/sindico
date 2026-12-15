using System.Security.Claims;
using Sindico.Building.Infrastructure;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Building.Endpoints.Polls;

public sealed class ListPolls : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/building/polls", Handle).RequirePermission(Permissions.BuildingRead).WithTags("Building");

    /// <summary>
    ///     Returns the polls of the building, newest first, with the count that can be shown and the votes of the reader.
    /// </summary>
    private static async Task<IResult> Handle(PollDesk desk, TimeProvider clock, ClaimsPrincipal session, CancellationToken ct) =>
        Results.Ok((await desk.ListAsync(session.UserId(), ct)).Select(v => PollResponse.From(v, session, clock)));
}
