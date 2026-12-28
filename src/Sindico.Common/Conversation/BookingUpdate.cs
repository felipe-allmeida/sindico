namespace Sindico.Common.Conversation;

public enum BookingOutcome
{
    Confirmed,
    Refused,
    Cancelled,

    /// <summary>
    ///     The day was given by a draw and another booking was drawn.
    /// </summary>
    NotDrawn,

    /// <summary>
    ///     The team confirmed the booking of someone else for the same day or shift.
    /// </summary>
    GaveWay,

    /// <summary>
    ///     The area was removed from the building, and the booking was cancelled with it.
    /// </summary>
    AreaRemoved,

    /// <summary>
    ///     The area was closed for a while on the day of the booking, and the booking was cancelled.
    /// </summary>
    AreaClosed,
}

/// <summary>
///     Represents what the team decided on the booking of a common area, for who asked for it to hear about.
/// </summary>
/// <param name="UserId">The person the area was booked for.</param>
/// <param name="Shift">The name of the shift, or an empty text for the whole day.</param>
/// <param name="Reason">Why the team refused or cancelled, or an empty text.</param>
/// <remarks>
///     Queued in the same save as the decision, and told outside the site by the conversation module.
/// </remarks>
public sealed record BookingUpdate(Guid CondoId, Guid UserId, string AreaName, DateOnly Date, string Shift, BookingOutcome Outcome, string Reason)
    : Sindico.Common.Jobs.IJob
{
    public static string Kind => "booking-update";
}
