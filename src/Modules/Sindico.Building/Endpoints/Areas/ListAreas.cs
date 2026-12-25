using Sindico.Building.Domain;
using Sindico.Building.Infrastructure;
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
    ///     Returns the common areas of the building that were not removed, by name, each with its photos and how it
    ///     stands now by the clock of the building.
    /// </summary>
    private static async Task<IResult> Handle(AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var areas = await db.Set<CommonArea>().AsNoTracking().Where(a => a.RemovedAt == null).OrderBy(a => a.Name).ToListAsync(ct);
        var photos = (await db.Set<AreaPhoto>().AsNoTracking().OrderBy(p => p.AddedAt).ThenBy(p => p.Id).ToListAsync(ct)).ToLookup(p => p.AreaId);
        var closures = await db.CurrentByAreaAsync(Sindico.Common.Time.CondoCalendar.Today(clock), ct);
        return Results.Ok(areas.Select(a => AreaResponse.From(a, photos[a.Id], clock, closures.GetValueOrDefault(a.Id))));
    }
}
