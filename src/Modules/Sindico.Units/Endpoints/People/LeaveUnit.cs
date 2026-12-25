using System.Security.Claims;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Units.Domain;

namespace Sindico.Units.Endpoints.People;

public sealed class LeaveUnit : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/units/{unitId:guid}/residents/{userId:guid}/exit", Handle)
            .RequirePermission(Permissions.UnitsWrite).RequirePermission(Permissions.MembersManage).WithTags("Units");

    /// <summary>
    ///     Takes a person out of a unit and, when it was their only one, out of the building.
    /// </summary>
    /// <remarks>
    ///     A resident with no other unit leaves the building in the same database operation: the membership goes,
    ///     and every <see cref="IMembershipObserver" /> ends what it keeps, which cancels the bookings for today or
    ///     later and leaves the past ones. A person with another unit, or with a role other than resident, only
    ///     loses the link (<see cref="UnitExit" />). The answer tells which of the two happened.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid unitId, Guid userId, AppDbContext db, IMemberDirectory members, IUpcomingBookings bookings, IMemberExit exit,
        ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        var occupancy = await db.Set<Occupancy>().FirstOrDefaultAsync(o => o.UnitId == unitId && o.UserId == userId, ct);
        if (occupancy is null) return UnitErrors.NotFound.ToProblem(http);

        var access = await PlanUnitExit.AccessAsync(unitId, userId, db, members, ct);
        if (access != ExitAccess.Lost)
        {
            db.Remove(occupancy);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new UnitExitResponse(access.ToString(), 0));
        }

        var cancelled = await bookings.CountAsync(userId, ct);
        if (await exit.RemoveAsync(session, userId, ct) is { } error) return error.ToProblem(http);
        return Results.Ok(new UnitExitResponse(access.ToString(), cancelled));
    }
}
