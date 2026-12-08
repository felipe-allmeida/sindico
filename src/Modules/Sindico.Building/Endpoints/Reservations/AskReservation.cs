using System.Security.Claims;
using Sindico.Building.Domain;
using Sindico.Common.Conversation;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Time;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Reservations;

public sealed record AskReservationRequest(Guid AreaId, DateOnly Date, string? Shift, string? Note);

public sealed class AskReservation : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/building/reservations", Handle).RequirePermission(Permissions.BuildingRead).WithTags("Building");

    /// <summary>
    ///     Books an area for who asks, for a day or one of its shifts.
    /// </summary>
    /// <remarks>
    ///     <para>
    ///         The booking is confirmed at once, or waits when the area asks for approval or the day is given by a
    ///         draw. A confirmed day or shift is refused. Several people can wait for the same one, and the same
    ///         person asks for it only once.
    ///     </para>
    ///     <para>
    ///         An area with a limit refuses who already holds that many bookings in the calendar month of the day
    ///         asked for, counting the ones that wait. The team is not limited.
    ///     </para>
    /// </remarks>
    private static async Task<IResult> Handle(AskReservationRequest request, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        var area = await db.Set<CommonArea>().AsNoTracking().FirstOrDefaultAsync(a => a.Id == request.AreaId && a.RemovedAt == null, ct);
        if (area is null) return BuildingErrors.AreaNotFound.ToProblem(http);
        var inDraw = await db.Set<DrawDate>().AnyAsync(d => d.AreaId == area.Id && d.Date == request.Date && d.DrawnAt == null, ct);
        var me = session.UserId();
        var asked = Reservation.Ask(area, me, request.Date, request.Shift, request.Note, CondoCalendar.Today(clock), clock.GetUtcNow(), inDraw);
        if (!asked.IsSuccess) return asked.Error!.ToProblem(http);

        var reservation = asked.Value!;
        var open = await db.Set<Reservation>().AsNoTracking()
            .Where(r => r.AreaId == area.Id && r.Date == reservation.Date && r.Shift == reservation.Shift
                && (r.Status == ReservationStatus.Pending || r.Status == ReservationStatus.Confirmed))
            .Select(r => new { r.UserId, r.Status }).ToListAsync(ct);
        if (open.Any(r => r.Status == ReservationStatus.Confirmed)) return BuildingErrors.ReservationSlotTaken.ToProblem(http);
        if (open.Any(r => r.UserId == me)) return BuildingErrors.ReservationDuplicate.ToProblem(http);
        // A booking that is confirmed at once does not pass in front of one that still waits.
        if (reservation.Status == ReservationStatus.Confirmed && open.Count > 0) return BuildingErrors.ReservationSlotTaken.ToProblem(http);

        if (area.BookingMaxPerMonth is { } limit && !session.IsTeam())
        {
            var first = new DateOnly(reservation.Date.Year, reservation.Date.Month, 1);
            var held = await db.Set<Reservation>().CountAsync(r => r.AreaId == area.Id && r.UserId == me && r.Date >= first && r.Date < first.AddMonths(1)
                && (r.Status == ReservationStatus.Pending || r.Status == ReservationStatus.Confirmed), ct);
            if (held >= limit) return BuildingErrors.ReservationMonthLimit.ToProblem(http);
        }

        db.Add(reservation);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            // Two people asked for the same day at the same moment, and the other one was saved first.
            return BuildingErrors.ReservationSlotTaken.ToProblem(http);
        }

        return Results.Created($"/building/reservations/{reservation.Id}", ReservationResponse.From(reservation, area.Name, reservation.UserId));
    }
}
