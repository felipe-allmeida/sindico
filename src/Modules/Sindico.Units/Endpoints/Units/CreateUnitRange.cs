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

public sealed class CreateUnitRange : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/units/range", Handle).RequirePermission(Permissions.UnitsWrite).WithTags("Units");

    /// <summary>
    ///     Creates the units of a range, in one or more towers, in one action.
    /// </summary>
    /// <remarks>
    ///     The range is read again here, as <see cref="PlanUnits" /> showed it. Units that already exist stay as they
    ///     are and are counted, so the same range can be sent twice. Nothing is created when the range describes more
    ///     than <see cref="UnitRange.MaxUnits" /> units.
    /// </remarks>
    private static async Task<IResult> Handle(
        UnitRangeRequest request, AppDbContext db, PartDirectory parts, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var plan = await PlanUnits.ReadAsync(request, db, parts, ct);
        if (!plan.IsSuccess) return plan.Error!.ToProblem(http);

        var now = clock.GetUtcNow();
        foreach (var (block, fresh) in plan.Value!.Blocks)
        {
            foreach (var number in fresh)
            {
                var created = Unit.Create(block, number, now, plan.Value.Part);
                if (!created.IsSuccess) return created.Error!.ToProblem(http);
                db.Add(created.Value!);
            }
        }

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException e) when (e.IsUniqueViolation())
        {
            return UnitErrors.AlreadyExists.ToProblem(http);
        }
        return Results.Ok(plan.Value.Response);
    }
}
