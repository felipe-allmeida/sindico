using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Areas;

public sealed class ListAreas : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/building/areas", Handle).RequirePermission(Permissions.BuildingRead).WithTags("Building");

    /// <summary>
    ///     Returns the common areas of the building that were not removed, by name.
    /// </summary>
    private static async Task<IResult> Handle(AppDbContext db, CancellationToken ct)
    {
        var areas = await db.Set<CommonArea>().AsNoTracking().Where(a => a.RemovedAt == null).OrderBy(a => a.Name).ToListAsync(ct);
        return Results.Ok(areas.Select(AreaResponse.From));
    }
}
