using Sindico.Common.Results;

namespace Sindico.Building;

/// <summary>
///     Provides the errors of the bookings and the draws.
/// </summary>
/// <remarks>
///     The translations are in <c>Resources/ReservationErrors.pt-BR.resx</c>. An error of a new area goes in a class of its
///     own, with its own resource file, and <see cref="ErrorLocalizer" /> finds it.
/// </remarks>
public static class ReservationErrors
{
    public static readonly Error ReservationDayClosed = new("building.reservation_day_closed", "The area is closed on that day.", ErrorKind.Conflict);
    public static readonly Error ReservationNotFound = new("building.reservation_not_found", "Booking not found.", ErrorKind.NotFound);
    public static readonly Error ReservationNotHere = new("building.reservation_not_here", "This area is not booked here.");
    public static readonly Error ReservationDatePast = new("building.reservation_date_past", "Choose today or a day ahead.");
    public static readonly Error ReservationDateTooFar = new("building.reservation_date_too_far", "A booking is made at most 180 days ahead.");
    public static readonly Error ReservationShiftUnknown = new("building.reservation_shift_unknown", "Choose one of the shifts of the area.");
    public static readonly Error ReservationNoteTooLong = new("building.reservation_note_too_long", "The note takes at most 300 characters.");
    public static readonly Error ReservationSlotTaken = new("building.reservation_slot_taken", "Someone already booked this.", ErrorKind.Conflict);
    public static readonly Error ReservationClosed = new("building.reservation_closed", "This booking was already decided or cancelled.", ErrorKind.Conflict);
    public static readonly Error ReservationCancelTooLate = new("building.reservation_cancel_too_late", "A booking can be cancelled until the day before. Talk to the management team.", ErrorKind.Conflict);
    public static readonly Error ReservationMonthLimit = new("building.reservation_month_limit", "You already reached the limit of bookings of this area in that month.", ErrorKind.Conflict);
    public static readonly Error ReservationDuplicate = new("building.reservation_duplicate", "You already asked for this.", ErrorKind.Conflict);
    public static readonly Error ReservationInDraw = new("building.reservation_in_draw", "This day is given by a draw. Run the draw to confirm.", ErrorKind.Conflict);
    public static readonly Error DrawNotFound = new("building.draw_not_found", "Draw not found.", ErrorKind.NotFound);
    public static readonly Error DrawTitleRequired = new("building.draw_title_required", "Tell what the day is.");
    public static readonly Error DrawTitleTooLong = new("building.draw_title_too_long", "The name of the day takes at most 60 characters.");
    public static readonly Error DrawAlreadyRun = new("building.draw_already_run", "This draw was already run.", ErrorKind.Conflict);
    public static readonly Error DrawDateTaken = new("building.draw_date_taken", "This day already has a draw or a confirmed booking.", ErrorKind.Conflict);
}
