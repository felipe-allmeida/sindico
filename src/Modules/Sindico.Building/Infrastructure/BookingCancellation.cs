using Sindico.Building.Domain;
using Sindico.Common.Conversation;
using Sindico.Common.Jobs;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Infrastructure;

/// <summary>
///     Cancels the bookings that something else takes down, such as the removal of an area, and queues what each
///     person hears about it.
/// </summary>
/// <remarks>
///     <para>
///         Nothing is saved here: the bookings are changed and the notices are queued in the unit of work of the
///         caller, so they are stored in the same save as what caused them, or not at all.
///     </para>
///     <para>
///         Each cancelled booking queues one <see cref="BookingUpdate" />, which the conversation tells its person
///         once. Who cancels is not told about a booking of their own.
///     </para>
/// </remarks>
public sealed class BookingCancellation(AppDbContext db, TimeProvider clock, IJobQueue jobs)
{
    /// <summary>
    ///     Returns the bookings of an area that still stand, from a day on and until another when one is given, by date.
    /// </summary>
    public async Task<List<Reservation>> OpenOfAreaAsync(Guid areaId, DateOnly from, DateOnly? until, CancellationToken ct) =>
        await db.Set<Reservation>()
            .Where(r => r.AreaId == areaId && r.Date >= from && (until == null || r.Date <= until)
                && (r.Status == ReservationStatus.Pending || r.Status == ReservationStatus.Confirmed))
            .OrderBy(r => r.Date).ThenBy(r => r.ShiftHours).ThenBy(r => r.CreatedAt).ToListAsync(ct);

    /// <summary>
    ///     Cancels each booking that still stands and queues the notice to who booked it.
    /// </summary>
    /// <param name="reservations">Bookings tracked by the unit of work, of one area.</param>
    /// <param name="cause">Why they are cancelled, kept on each booking.</param>
    /// <param name="outcome">What the person is told.</param>
    /// <param name="reason">What the team wrote about it, or nothing.</param>
    /// <param name="actor">Who cancels, when it is a person.</param>
    /// <returns>How many bookings were cancelled.</returns>
    public int Cancel(IEnumerable<Reservation> reservations, string areaName, ReservationCause cause, BookingOutcome outcome, string? reason, Guid? actor)
    {
        var (now, cancelled) = (clock.GetUtcNow(), 0);
        foreach (var reservation in reservations)
        {
            if (reservation.CancelFor(cause, reason, now) is not null) continue;
            cancelled++;
            if (reservation.UserId != actor)
                jobs.Enqueue(new BookingUpdate(reservation.CondoId, reservation.UserId, areaName, reservation.Date, reservation.Shift, outcome, reservation.Answer));
        }

        return cancelled;
    }
}
