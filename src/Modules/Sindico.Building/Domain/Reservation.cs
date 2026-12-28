using Sindico.Common.Audit;
using Sindico.Common.Results;
using Sindico.Common.Tenancy;

namespace Sindico.Building.Domain;

public enum ReservationStatus
{
    Pending,
    Confirmed,
    Refused,
    Cancelled,
}

/// <summary>
///     Tells why a booking was refused when it was not the team that refused it by hand.
/// </summary>
public enum ReservationCause
{
    None,

    /// <summary>
    ///     The team confirmed the booking of someone else for the same day or shift.
    /// </summary>
    OtherConfirmed,

    /// <summary>
    ///     The day was given by a draw and another booking was drawn.
    /// </summary>
    NotDrawn,

    /// <summary>
    ///     The area was removed from the building while the booking still stood.
    /// </summary>
    AreaRemoved,

    /// <summary>
    ///     The area was closed for a while on the day of the booking.
    /// </summary>
    AreaClosed,

    /// <summary>
    ///     Who booked left the building, so the booking was cancelled with the departure.
    /// </summary>
    PersonLeft,
}

/// <summary>
///     Represents the booking of a common area by one person, for one day or one shift of a day.
/// </summary>
/// <remarks>
///     <para>
///         Only an area booked with the team takes one. It starts confirmed, or waiting when the area
///         asks for approval or the day is given by a draw. A confirmed booking holds the day or the shift. Several people
///         can wait for the same one, and when one is confirmed the others give way.
///     </para>
///     <para>
///         The name and the hours of the shift are copied when the booking is asked for, so a later change of the
///         shifts of the area does not rewrite what was agreed.
///     </para>
/// </remarks>
public sealed class Reservation : ITenantOwned, IChangeTracked
{
    public const int NoteMaxLength = 300;
    public const int MaxDaysAhead = 180;

    private Reservation() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid AreaId { get; private set; }

    /// <summary>
    ///     Gets the person the area is booked for.
    /// </summary>
    public Guid UserId { get; private set; }

    public DateOnly Date { get; private set; }

    /// <summary>
    ///     Gets the name of the shift, or an empty text when the booking takes the whole day.
    /// </summary>
    public string Shift { get; private set; } = "";

    /// <summary>
    ///     Gets the hours of the shift, such as "19:00-23:00", or an empty text for the whole day.
    /// </summary>
    public string ShiftHours { get; private set; } = "";

    public string Note { get; private set; } = "";
    public ReservationStatus Status { get; private set; }

    /// <summary>
    ///     Gets why the team refused or cancelled, when it told.
    /// </summary>
    public string Answer { get; private set; } = "";

    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset? DecidedAt { get; private set; }

    /// <summary>
    ///     Gets why the booking was refused, when it gave way to another one.
    /// </summary>
    public ReservationCause Cause { get; private set; }

    /// <summary>
    ///     Gets whether the booking still stands: it waits or is confirmed.
    /// </summary>
    public bool IsOpen => Status is ReservationStatus.Pending or ReservationStatus.Confirmed;

    /// <param name="inDraw">Whether the day is given by a draw that was not run yet.</param>
    public static Result<Reservation> Ask(CommonArea area, Guid userId, DateOnly date, string? shift, string? note, DateOnly today, DateTimeOffset now, bool inDraw = false)
    {
        if (area.IsRemoved || area.Booking != BookingMode.Team) return ReservationErrors.ReservationNotHere;
        if (date < today) return ReservationErrors.ReservationDatePast;
        if (date > today.AddDays(MaxDaysAhead)) return ReservationErrors.ReservationDateTooFar;
        if (!area.Schedule.OpensOn(date)) return ReservationErrors.ReservationDayClosed;
        var text = (note ?? "").Trim();
        if (text.Length > NoteMaxLength) return ReservationErrors.ReservationNoteTooLong;

        AreaShift? chosen = null;
        if (area.BookingPeriod == BookingPeriod.Shift)
        {
            var name = (shift ?? "").Trim();
            chosen = area.Shifts.FirstOrDefault(s => string.Equals(s.Name, name, StringComparison.OrdinalIgnoreCase));
            if (chosen is null) return ReservationErrors.ReservationShiftUnknown;
        }

        return new Reservation
        {
            Id = Guid.CreateVersion7(), AreaId = area.Id, UserId = userId, Date = date, Note = text, CreatedAt = now,
            Shift = chosen?.Name ?? "", ShiftHours = chosen is null ? "" : $"{chosen.StartText}-{chosen.EndText}",
            Status = inDraw || area.BookingNeedsApproval ? ReservationStatus.Pending : ReservationStatus.Confirmed,
        };
    }

    public Error? Confirm(DateTimeOffset now)
    {
        if (Status != ReservationStatus.Pending) return ReservationErrors.ReservationClosed;
        (Status, DecidedAt) = (ReservationStatus.Confirmed, now);
        return null;
    }

    public Error? Refuse(string? reason, DateTimeOffset now)
    {
        if (Status != ReservationStatus.Pending) return ReservationErrors.ReservationClosed;
        return Close(ReservationStatus.Refused, reason, now);
    }

    /// <summary>
    ///     Refuses a booking that waits because another one got the day or the shift.
    /// </summary>
    public Error? GiveWay(ReservationCause cause, DateTimeOffset now)
    {
        if (Status != ReservationStatus.Pending) return ReservationErrors.ReservationClosed;
        (Status, Cause, DecidedAt) = (ReservationStatus.Refused, cause, now);
        return null;
    }

    /// <param name="today">The day it is at the building.</param>
    /// <param name="byTeam">Whether the team cancels it. Who booked cancels only until the day before.</param>
    public Error? Cancel(string? reason, DateTimeOffset now, DateOnly today, bool byTeam)
    {
        if (!IsOpen) return ReservationErrors.ReservationClosed;
        if (!byTeam && Date <= today) return ReservationErrors.ReservationCancelTooLate;
        return Close(ReservationStatus.Cancelled, reason, now);
    }

    /// <summary>
    ///     Cancels the booking because who booked left the building.
    /// </summary>
    /// <param name="now">The moment of the departure.</param>
    /// <remarks>
    ///     A booking already refused or cancelled stays as it is.
    /// </remarks>
    public void EndWithDeparture(DateTimeOffset now)
    {
        if (IsOpen) (Status, Cause, DecidedAt) = (ReservationStatus.Cancelled, ReservationCause.PersonLeft, now);
    }

    /// <summary>
    ///     Cancels a booking that still stands because of something that happened to the area, such as its removal.
    /// </summary>
    /// <remarks>
    ///     The day of the booking does not hold it back: what happened to the area takes every booking it reaches.
    /// </remarks>
    public Error? CancelFor(ReservationCause cause, string? reason, DateTimeOffset now)
    {
        if (!IsOpen) return ReservationErrors.ReservationClosed;
        if (Close(ReservationStatus.Cancelled, reason, now) is { } error) return error;
        Cause = cause;
        return null;
    }

    private Error? Close(ReservationStatus status, string? reason, DateTimeOffset now)
    {
        var text = (reason ?? "").Trim();
        if (text.Length > NoteMaxLength) return ReservationErrors.ReservationNoteTooLong;
        (Status, Answer, DecidedAt) = (status, text, now);
        return null;
    }
}
