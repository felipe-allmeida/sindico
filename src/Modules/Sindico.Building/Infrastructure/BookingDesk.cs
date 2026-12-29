using Sindico.Building.Domain;
using Sindico.Common.Conversation;
using Sindico.Common.Results;
using Sindico.Common.Time;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Infrastructure;

/// <summary>
///     Asks for bookings and tells how a day stands, for the site and for the conversation alike.
/// </summary>
/// <remarks>
///     <para>
///         A booking is confirmed at once, or waits when the area asks for approval or the day is given by a draw.
///         A confirmed day or shift is refused. Several people can wait for the same one, and the same person asks
///         for it only once.
///     </para>
///     <para>
///         An area with a limit refuses who already holds that many bookings in the calendar month of the day asked
///         for, counting the ones that wait. The team is not limited.
///     </para>
/// </remarks>
public sealed class BookingDesk(AppDbContext db, TimeProvider clock) : IBookingDesk
{
    /// <summary>
    ///     Stores a booking of an area for a person, or returns why it is refused.
    /// </summary>
    public async Task<Result<(Reservation Reservation, string AreaName)>> BookAsync(
        Guid userId, bool team, Guid areaId, DateOnly date, string? shift, string? note, CancellationToken ct)
    {
        var area = await db.Set<CommonArea>().AsNoTracking().FirstOrDefaultAsync(a => a.Id == areaId && a.RemovedAt == null, ct);
        if (area is null) return BuildingErrors.AreaNotFound;
        var inDraw = await db.Set<DrawDate>().AnyAsync(d => d.AreaId == area.Id && d.Date == date && d.DrawnAt == null, ct);
        var asked = Reservation.Ask(area, userId, date, shift, note, CondoCalendar.Today(clock), clock.GetUtcNow(), inDraw);
        if (!asked.IsSuccess) return asked.Error!;
        if (await db.ClosedOnAsync(area.Id, date, ct)) return ReservationErrors.ReservationDayClosed;

        var reservation = asked.Value!;
        var open = await db.Set<Reservation>().AsNoTracking()
            .Where(r => r.AreaId == area.Id && r.Date == reservation.Date && r.Shift == reservation.Shift
                && (r.Status == ReservationStatus.Pending || r.Status == ReservationStatus.Confirmed))
            .Select(r => new { r.UserId, r.Status }).ToListAsync(ct);
        if (open.Any(r => r.Status == ReservationStatus.Confirmed)) return ReservationErrors.ReservationSlotTaken;
        if (open.Any(r => r.UserId == userId)) return ReservationErrors.ReservationDuplicate;
        // A booking that is confirmed at once does not pass in front of one that still waits.
        if (reservation.Status == ReservationStatus.Confirmed && open.Count > 0) return ReservationErrors.ReservationSlotTaken;

        if (area.BookingMaxPerMonth is { } limit && !team)
        {
            var first = new DateOnly(reservation.Date.Year, reservation.Date.Month, 1);
            var held = await db.Set<Reservation>().CountAsync(r => r.AreaId == area.Id && r.UserId == userId && r.Date >= first && r.Date < first.AddMonths(1)
                && (r.Status == ReservationStatus.Pending || r.Status == ReservationStatus.Confirmed), ct);
            if (held >= limit) return ReservationErrors.ReservationMonthLimit;
        }

        db.Add(reservation);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            // Two people asked for the same day at the same moment, and the other one was saved first.
            db.Entry(reservation).State = EntityState.Detached;
            return ReservationErrors.ReservationSlotTaken;
        }

        return (reservation, area.Name);
    }

    public async Task<Result<AskedBooking>> AskAsync(Guid userId, bool team, Guid areaId, DateOnly date, string? shift, string? note, CancellationToken ct)
    {
        var booked = await BookAsync(userId, team, areaId, date, shift, note, ct);
        if (!booked.IsSuccess) return booked.Error!;
        var reservation = booked.Value.Reservation;
        var confirmed = reservation.Status == ReservationStatus.Confirmed;
        return new AskedBooking(reservation.Id, confirmed, !confirmed
            && await db.Set<DrawDate>().AnyAsync(d => d.AreaId == areaId && d.Date == date && d.DrawnAt == null, ct));
    }

    /// <summary>
    ///     The most bookings of a person shown at once.
    /// </summary>
    public const int MaxMine = 30;

    public async Task<IReadOnlyList<HeldBooking>> MineAsync(Guid userId, CancellationToken ct)
    {
        var today = CondoCalendar.Today(clock);
        var mine = await db.Set<Reservation>().AsNoTracking()
            .Where(r => r.UserId == userId && r.Date >= today && (r.Status == ReservationStatus.Pending || r.Status == ReservationStatus.Confirmed))
            .OrderBy(r => r.Date).ThenBy(r => r.Shift).Take(MaxMine).ToListAsync(ct);
        var ids = mine.Select(r => r.AreaId).Distinct().ToList();
        var names = await db.Set<CommonArea>().AsNoTracking().Where(a => ids.Contains(a.Id)).ToDictionaryAsync(a => a.Id, a => a.Name, ct);
        return [.. mine.Select(r => new HeldBooking(r.Id, names.GetValueOrDefault(r.AreaId, ""), r.Date, r.Shift, r.Status == ReservationStatus.Confirmed))];
    }

    public async Task<Error?> CancelAsync(Guid userId, bool team, Guid bookingId, CancellationToken ct)
    {
        var reservation = await db.Set<Reservation>().FirstOrDefaultAsync(r => r.Id == bookingId, ct);
        if (reservation is null || reservation.UserId != userId) return ReservationErrors.ReservationNotFound;
        if (reservation.Cancel(null, clock.GetUtcNow(), CondoCalendar.Today(clock), team) is { } error) return error;
        await db.SaveChangesAsync(ct);
        return null;
    }

    public async Task<IReadOnlyList<BookingSlot>> DayAsync(Guid areaId, DateOnly date, CancellationToken ct)
    {
        var area = await db.Set<CommonArea>().AsNoTracking().FirstOrDefaultAsync(a => a.Id == areaId && a.RemovedAt == null, ct);
        if (area is null || area.Booking != BookingMode.Team) return [];
        var draw = await db.Set<DrawDate>().AsNoTracking().Where(d => d.AreaId == areaId && d.Date == date && d.DrawnAt == null)
            .Select(d => d.Title).FirstOrDefaultAsync(ct);
        var open = await db.Set<Reservation>().AsNoTracking()
            .Where(r => r.AreaId == areaId && r.Date == date && (r.Status == ReservationStatus.Pending || r.Status == ReservationStatus.Confirmed))
            .Select(r => new { r.Shift, r.Status }).ToListAsync(ct);

        IReadOnlyList<string> shifts = area.BookingPeriod == BookingPeriod.Shift ? [.. area.Shifts.Select(s => s.Name)] : [""];
        return [.. shifts.Select(shift =>
        {
            var there = open.Where(r => r.Shift == shift).ToList();
            var state = there.Any(r => r.Status == ReservationStatus.Confirmed) ? SlotState.Taken
                : draw is not null ? SlotState.InDraw
                : there.Count > 0 ? area.BookingNeedsApproval ? SlotState.Asked : SlotState.Taken
                : SlotState.Free;
            return new BookingSlot(shift, state, state == SlotState.InDraw ? draw! : "");
        })];
    }
}
