using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Units.Domain;
using Sindico.Units.Infrastructure;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Units.Endpoints.Units;

public sealed record EditUnitRequest(string? Part, string? Block, string? Number);

public sealed class EditUnit : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/units/{unitId:guid}", Handle).RequirePermission(Permissions.UnitsWrite).WithTags("Units");

    /// <summary>
    ///     Corrects the part, the block and the number of a unit of the condo.
    /// </summary>
    /// <remarks>
    ///     The people linked to the unit stay linked. Another unit with the same part, block and number is a conflict.
    ///     The part has to be one of the registered ones, or none in a building that is a single condo.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid unitId, EditUnitRequest request, AppDbContext db, PartDirectory parts, HttpContext http, CancellationToken ct)
    {
        var unit = await db.Set<Unit>().FirstOrDefaultAsync(u => u.Id == unitId, ct);
        if (unit is null) return UnitErrors.NotFound.ToProblem(http);
        if (unit.Edit(request.Part, request.Block, request.Number) is { } error) return error.ToProblem(http);

        var (part, block, number) = (unit.Part, unit.Block, unit.Number);
        if (!await parts.AcceptsAsync(part, ct)) return UnitErrors.UnknownPart.ToProblem(http);
        if (await db.Set<Unit>().AnyAsync(u => u.Id != unitId && u.Part == part && u.Block == block && u.Number == number, ct))
            return UnitErrors.AlreadyExists.ToProblem(http);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException e) when (e.IsUniqueViolation())
        {
            return UnitErrors.AlreadyExists.ToProblem(http);
        }
        return Results.NoContent();
    }
}
