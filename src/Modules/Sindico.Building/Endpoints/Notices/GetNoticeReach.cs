using Sindico.Common.Conversation;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Building.Endpoints.Notices;

public sealed class GetNoticeReach : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/building/notices/reach", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Returns how many people a notice sent now would go to, by the way it reaches them.
    /// </summary>
    /// <remarks>
    ///     Only counts leave: nobody is named. The people of the condo may change before the notice is sent, so the
    ///     counts of the sending may differ a little.
    /// </remarks>
    private static async Task<IResult> Handle(IAnnouncementLog log, CancellationToken ct) => Results.Ok(await log.ReachAsync(ct));
}
