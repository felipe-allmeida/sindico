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
///     Represents the booking of a common area by one person, for one day or one shift of a day.
/// </summary>
/// <remarks>
///     <para>
///         Only an area booked with the team takes one. It starts confirmed, or waiting for the team when the area
///         asks for approval. While it waits or is confirmed it holds the day or the shift, and nobody else can
///         book it.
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

    public bool HoldsTheSlot => Status is ReservationStatus.Pending or ReservationStatus.Confirmed;

    public static Result<Reservation> Ask(CommonArea area, Guid userId, DateOnly date, string? shift, string? note, DateOnly today, DateTimeOffset now)
    {
        if (area.IsRemoved || area.Booking != BookingMode.Team) return BuildingErrors.ReservationNotHere;
        if (date < today) return BuildingErrors.ReservationDatePast;
        if (date > today.AddDays(MaxDaysAhead)) return BuildingErrors.ReservationDateTooFar;
        var text = (note ?? "").Trim();
        if (text.Length > NoteMaxLength) return BuildingErrors.ReservationNoteTooLong;

        AreaShift? chosen = null;
        if (area.BookingPeriod == BookingPeriod.Shift)
        {
            var name = (shift ?? "").Trim();
            chosen = area.Shifts.FirstOrDefault(s => string.Equals(s.Name, name, StringComparison.OrdinalIgnoreCase));
            if (chosen is null) return BuildingErrors.ReservationShiftUnknown;
        }

        return new Reservation
        {
            Id = Guid.CreateVersion7(), AreaId = area.Id, UserId = userId, Date = date, Note = text, CreatedAt = now,
            Shift = chosen?.Name ?? "", ShiftHours = chosen is null ? "" : $"{chosen.StartText}-{chosen.EndText}",
            Status = area.BookingNeedsApproval ? ReservationStatus.Pending : ReservationStatus.Confirmed,
        };
    }

    public Error? Confirm(DateTimeOffset now)
    {
        if (Status != ReservationStatus.Pending) return BuildingErrors.ReservationClosed;
        (Status, DecidedAt) = (ReservationStatus.Confirmed, now);
        return null;
    }

    public Error? Refuse(string? reason, DateTimeOffset now)
    {
        if (Status != ReservationStatus.Pending) return BuildingErrors.ReservationClosed;
        return Close(ReservationStatus.Refused, reason, now);
    }

    public Error? Cancel(string? reason, DateTimeOffset now)
    {
        if (!HoldsTheSlot) return BuildingErrors.ReservationClosed;
        return Close(ReservationStatus.Cancelled, reason, now);
    }

    private Error? Close(ReservationStatus status, string? reason, DateTimeOffset now)
    {
        var text = (reason ?? "").Trim();
        if (text.Length > NoteMaxLength) return BuildingErrors.ReservationNoteTooLong;
        (Status, Answer, DecidedAt) = (status, text, now);
        return null;
    }
}
