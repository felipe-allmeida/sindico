using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Units.Domain;

namespace Sindico.Units.Endpoints.People;

/// <summary>
///     Represents what leaving a unit does to a person.
/// </summary>
/// <param name="Access">The name of an <see cref="ExitAccess" />.</param>
/// <param name="Bookings">How many bookings for today or later are cancelled; zero when the access is kept.</param>
public sealed record UnitExitResponse(string Access, int Bookings);

public sealed class PlanUnitExit : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/units/{unitId:guid}/residents/{userId:guid}/exit", Handle)
            .RequirePermission(Permissions.UnitsWrite).RequirePermission(Permissions.MembersManage).WithTags("Units");

    /// <summary>
    ///     Tells what would happen if a person left a unit, without changing anything.
    /// </summary>
    private static async Task<IResult> Handle(
        Guid unitId, Guid userId, AppDbContext db, IMemberDirectory members, IUpcomingBookings bookings, HttpContext http, CancellationToken ct)
    {
        if (!await db.Set<Occupancy>().AnyAsync(o => o.UnitId == unitId && o.UserId == userId, ct)) return UnitErrors.NotFound.ToProblem(http);

        var access = await AccessAsync(unitId, userId, db, members, ct);
        return Results.Ok(new UnitExitResponse(access.ToString(), access == ExitAccess.Lost ? await bookings.CountAsync(userId, ct) : 0));
    }

    /// <summary>
    ///     Returns what happens to the access of a person who leaves a unit of the condo of the request.
    /// </summary>
    /// <remarks>
    ///     A link left behind by someone who is no longer in the condo has no access to lose: it counts as kept by
    ///     another unit, so that only the link is removed.
    /// </remarks>
    internal static async Task<ExitAccess> AccessAsync(Guid unitId, Guid userId, AppDbContext db, IMemberDirectory members, CancellationToken ct)
    {
        var roles = await members.RolesAsync([userId], ct);
        if (!roles.TryGetValue(userId, out var role)) return ExitAccess.OtherUnit;
        return UnitExit.Access(await db.Set<Occupancy>().CountAsync(o => o.UserId == userId && o.UnitId != unitId, ct), role);
    }
}
