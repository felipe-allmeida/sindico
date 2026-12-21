using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Units.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Units.Endpoints.Units;

public sealed class DeleteUnit : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapDelete("/units/{unitId:guid}", Handle).RequirePermission(Permissions.UnitsWrite).WithTags("Units");

    /// <summary>
    ///     Deletes a unit of the condo that has no history, with the links of its people.
    /// </summary>
    /// <remarks>
    ///     A unit is kept when any module answers, through <see cref="IUnitHistory" />, that it recorded something for
    ///     the unit or for the people linked to it. The people themselves stay in the condo. The unit and each link
    ///     taken out are recorded in the change log.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid unitId, AppDbContext db, IEnumerable<IUnitHistory> histories, HttpContext http, CancellationToken ct)
    {
        var unit = await db.Set<Unit>().FirstOrDefaultAsync(u => u.Id == unitId, ct);
        if (unit is null) return UnitErrors.NotFound.ToProblem(http);

        var links = await db.Set<Occupancy>().Where(o => o.UnitId == unitId).ToListAsync(ct);
        var record = new UnitRecord(unit.Id, unit.Number, [.. links.Select(o => o.UserId)]);
        foreach (var history in histories)
            if (await history.HasAnyAsync(record, ct))
                return UnitErrors.HasHistory.ToProblem(http);

        db.RemoveRange(links);
        db.Remove(unit);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException e) when (e.IsConstraintViolation())
        {
            return UnitErrors.HasHistory.ToProblem(http);
        }
        return Results.NoContent();
    }
}
