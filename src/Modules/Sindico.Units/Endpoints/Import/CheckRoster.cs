using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Units.Infrastructure;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Units.Endpoints.Import;

public sealed class CheckRoster : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/units/import/check", Handle)
            .RequirePermission(Permissions.UnitsWrite).RequirePermission(Permissions.MembersManage).WithTags("Units");

    /// <summary>
    ///     Checks again the lines of a roster after the team corrected them, without saving anything.
    /// </summary>
    private static async Task<IResult> Handle(RosterRequest request, RosterDesk desk, HttpContext http, CancellationToken ct)
    {
        var lines = request.Lines ?? [];
        if (lines.Count > RosterDesk.MaxLines) return UnitErrors.ImportTooMany.ToProblem(http);
        var rows = await desk.CheckAsync(lines, ct);
        return Results.Ok(new RosterResponse(null, [.. rows.Select(RosterLineResponse.From)], await desk.NewPartsAsync(rows, ct)));
    }
}
