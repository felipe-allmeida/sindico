using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Units.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Units.Endpoints.Units.RemoveResident;

public sealed class RemoveResident : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapDelete("/units/{unitId:guid}/residents/{userId:guid}", Handle)
            .RequirePermission(Permissions.UnitsWrite).WithTags("Units");

    private static async Task<IResult> Handle(Guid unitId, Guid userId, AppDbContext db, HttpContext http, CancellationToken ct)
    {
        var occupancy = await db.Set<Occupancy>().FirstOrDefaultAsync(o => o.UnitId == unitId && o.UserId == userId, ct);
        if (occupancy is null) return UnitErrors.NotFound.ToProblem(http);

        db.Remove(occupancy);
        await db.SaveChangesAsync(ct);
        return Results.NoContent();
    }
}
