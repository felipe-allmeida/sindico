using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Units.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Units.Endpoints.Units.CreateUnits;

public sealed record CreateUnitsRequest(string? Block, IReadOnlyList<string?>? Numbers, string? Part = null);
public sealed record CreateUnitsResponse(int Created, int AlreadyExisting);

public sealed class CreateUnits : IEndpoint
{
    public const int MaxPerRequest = 500;

    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/units", Handle).RequirePermission(Permissions.UnitsWrite).WithTags("Units");

    /// <summary>
    ///     Creates the units of a block of a part from a list of numbers.
    /// </summary>
    /// <remarks>
    ///     Numbers that already exist in the block, or that repeat in the list, are skipped and counted, so that the
    ///     same list can be sent twice.
    /// </remarks>
    private static async Task<IResult> Handle(
        CreateUnitsRequest request, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var numbers = request.Numbers ?? [];
        if (numbers.Count == 0) return UnitErrors.NumberRequired.ToProblem(http);
        if (numbers.Count > MaxPerRequest) return UnitErrors.TooMany.ToProblem(http);

        var now = clock.GetUtcNow();
        var units = new List<Unit>();
        foreach (var number in numbers)
        {
            var created = Unit.Create(request.Block, number, now, request.Part);
            if (!created.IsSuccess) return created.Error!.ToProblem(http);
            units.Add(created.Value!);
        }

        var (part, block) = (units[0].Part, units[0].Block);
        var existing = (await db.Set<Unit>().Where(u => u.Part == part && u.Block == block).Select(u => u.Number).ToListAsync(ct)).ToHashSet();
        var fresh = units.Where(u => existing.Add(u.Number)).ToList();

        db.AddRange(fresh);
        await db.SaveChangesAsync(ct);
        return Results.Ok(new CreateUnitsResponse(fresh.Count, units.Count - fresh.Count));
    }
}
