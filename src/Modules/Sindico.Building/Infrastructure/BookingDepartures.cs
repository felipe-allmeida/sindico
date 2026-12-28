using Microsoft.EntityFrameworkCore;
using Sindico.Building.Domain;
using Sindico.Common.Security;
using Sindico.Common.Time;
using Sindico.Persistence;

namespace Sindico.Building.Infrastructure;

/// <summary>
///     Cancels the bookings a person who leaves the condo still had ahead, and counts them before that.
/// </summary>
/// <remarks>
///     A booking for today or later that is pending or confirmed is cancelled, marked as ended because the person
///     left (<see cref="ReservationCause.PersonLeft" />); the ones of days gone by stay as they are. Nothing is
///     saved here: the identity module saves the bookings with the departure, and the change log keeps each one.
/// </remarks>
public sealed class BookingDepartures(AppDbContext db, TimeProvider clock) : IMembershipObserver, IUpcomingBookings
{
    public async Task LeavingAsync(Guid userId, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        foreach (var booking in await Ahead(userId).ToListAsync(ct)) booking.EndWithDeparture(now);
    }

    public Task<int> CountAsync(Guid userId, CancellationToken ct) => Ahead(userId).CountAsync(ct);

    private IQueryable<Reservation> Ahead(Guid userId)
    {
        var today = CondoCalendar.Today(clock);
        return db.Set<Reservation>().Where(r => r.UserId == userId && r.Date >= today
            && (r.Status == ReservationStatus.Pending || r.Status == ReservationStatus.Confirmed));
    }
}
