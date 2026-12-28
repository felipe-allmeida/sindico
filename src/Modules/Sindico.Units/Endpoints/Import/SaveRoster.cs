using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Units.Infrastructure;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Units.Endpoints.Import;

public sealed class SaveRoster : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/units/import", Handle)
            .RequirePermission(Permissions.UnitsWrite).RequirePermission(Permissions.MembersManage).WithTags("Units");

    /// <summary>
    ///     Saves the units, the people and the links of a roster the team has checked.
    /// </summary>
    /// <remarks>
    ///     The lines are checked again here, so what is saved never depends on what the site showed. Sending the
    ///     same lines again creates nothing: the answer counts what was already there. People enter as residents.
    ///     A condo the building does not have yet is created only with <c>createParts</c>.
    /// </remarks>
    private static async Task<IResult> Handle(RosterRequest request, RosterDesk desk, HttpContext http, CancellationToken ct) =>
        (await desk.SaveAsync(request.Lines ?? [], request.CreateParts, ct)).ToHttp(http);
}
