using System.Security.Claims;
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

public sealed record ReservationReason(string? Reason);

public sealed class DecideReservation : IEndpoint
{
    public void Map(IEndpointRouteBuilder app)
    {
        app.MapPut("/building/reservations/{id:guid}/confirm", Confirm).RequirePermission(Permissions.BuildingWrite).WithTags("Building");
        app.MapPut("/building/reservations/{id:guid}/refuse", Refuse).RequirePermission(Permissions.BuildingWrite).WithTags("Building");
        app.MapPut("/building/reservations/{id:guid}/cancel", Cancel).RequirePermission(Permissions.BuildingRead).WithTags("Building");
    }

    /// <summary>
    ///     Confirms a booking that waits, refuses the others that wait for the same day or shift, and tells each person.
    /// </summary>
    /// <remarks>
    ///     A day given by a draw that was not run yet is not confirmed by hand.
    /// </remarks>
    private static async Task<IResult> Confirm(Guid id, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, IJobQueue jobs, HttpContext http, CancellationToken ct)
    {
        var reservation = await db.Set<Reservation>().FirstOrDefaultAsync(r => r.Id == id, ct);
        if (reservation is null) return ReservationErrors.ReservationNotFound.ToProblem(http);
        if (await db.Set<DrawDate>().AnyAsync(d => d.AreaId == reservation.AreaId && d.Date == reservation.Date && d.DrawnAt == null, ct))
            return ReservationErrors.ReservationInDraw.ToProblem(http);
        var now = clock.GetUtcNow();
        if (reservation.Confirm(now) is { } error) return error.ToProblem(http);

        var others = await db.Set<Reservation>().Where(r => r.Id != id && r.AreaId == reservation.AreaId && r.Date == reservation.Date
            && r.Shift == reservation.Shift && r.Status == ReservationStatus.Pending).ToListAsync(ct);
        foreach (var other in others) other.GiveWay(ReservationCause.OtherConfirmed, now);
        var areaName = await db.AreaNameAsync(reservation.AreaId, ct);
        if (reservation.UserId != session.UserId()) jobs.Enqueue(reservation.Update(areaName, BookingOutcome.Confirmed));
        foreach (var other in others) jobs.Enqueue(other.Update(areaName, BookingOutcome.GaveWay));
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            // Someone else confirmed another booking of the same day at the same moment.
            return ReservationErrors.ReservationSlotTaken.ToProblem(http);
        }

        return Results.Ok(ReservationResponse.From(reservation, areaName, session.UserId()));
    }

    /// <summary>
    ///     Refuses a booking that waits for the team, with an optional reason, and tells who asked.
    /// </summary>
    private static Task<IResult> Refuse(Guid id, ReservationReason? body, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, IJobQueue jobs, HttpContext http, CancellationToken ct) =>
        DecideAsync(id, db, session, jobs, http, BookingOutcome.Refused, r => r.Refuse(body?.Reason, clock.GetUtcNow()), ct);

    /// <summary>
    ///     Cancels a booking, by who asked for it or by the team, which may tell why.
    /// </summary>
    private static Task<IResult> Cancel(Guid id, ReservationReason? body, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, IJobQueue jobs, HttpContext http, CancellationToken ct) =>
        DecideAsync(id, db, session, jobs, http, BookingOutcome.Cancelled, r => r.Cancel(session.IsTeam() ? body?.Reason : null, clock.GetUtcNow(), Sindico.Common.Time.CondoCalendar.Today(clock), session.IsTeam()), ct);

    private static async Task<IResult> DecideAsync(
        Guid id, AppDbContext db, ClaimsPrincipal session, IJobQueue jobs, HttpContext http, BookingOutcome outcome,
        Func<Reservation, Sindico.Common.Results.Error?> decide, CancellationToken ct)
    {
        var reservation = await db.Set<Reservation>().FirstOrDefaultAsync(r => r.Id == id, ct);
        if (reservation is null || (!session.IsTeam() && reservation.UserId != session.UserId())) return ReservationErrors.ReservationNotFound.ToProblem(http);
        if (decide(reservation) is { } error) return error.ToProblem(http);
        var areaName = await db.AreaNameAsync(reservation.AreaId, ct);
        if (reservation.UserId != session.UserId()) jobs.Enqueue(reservation.Update(areaName, outcome));

        await db.SaveChangesAsync(ct);
        return Results.Ok(ReservationResponse.From(reservation, areaName, session.UserId()));
    }
}
