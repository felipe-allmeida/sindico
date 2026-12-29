using System.Security.Claims;
using System.Security.Cryptography;
using Sindico.Building.Domain;
using Sindico.Common.Conversation;
using Sindico.Common.Endpoints;
using Sindico.Common.Jobs;
using Sindico.Common.Security;
using Sindico.Common.Time;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Reservations;

public sealed class RunDraw : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/building/draws/{id:guid}/run", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Draws who gets the day, or each shift of it, among the bookings that wait, and tells each person.
    /// </summary>
    /// <remarks>
    ///     The draw is run once. With nobody waiting it closes with no winner and the day is booked like any other.
    /// </remarks>
    private static async Task<IResult> Handle(Guid id, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, IJobQueue jobs, HttpContext http, CancellationToken ct)
    {
        var draw = await db.Set<DrawDate>().FirstOrDefaultAsync(d => d.Id == id, ct);
        if (draw is null) return ReservationErrors.DrawNotFound.ToProblem(http);
        var waiting = await db.Set<Reservation>().Where(r => r.AreaId == draw.AreaId && r.Date == draw.Date && r.Status == ReservationStatus.Pending).ToListAsync(ct);
        var run = draw.Run(waiting, RandomNumberGenerator.GetInt32, clock.GetUtcNow());
        if (!run.IsSuccess) return run.Error!.ToProblem(http);

        var areaName = await db.AreaNameAsync(draw.AreaId, ct);
        foreach (var result in run.Value!)
        {
            jobs.Enqueue(result.Winner.Update(areaName, BookingOutcome.Confirmed));
            foreach (var other in result.Others) jobs.Enqueue(other.Update(areaName, BookingOutcome.NotDrawn));
        }

        await db.SaveChangesAsync(ct);
        return Results.Ok(run.Value!.Select(r => ReservationResponse.From(r.Winner, areaName, session.UserId())));
    }
}
