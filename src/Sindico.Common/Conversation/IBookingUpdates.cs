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
}

/// <summary>
///     Represents what the team decided on the booking of a common area, for who asked for it to hear about.
/// </summary>
/// <param name="UserId">The person the area was booked for.</param>
/// <param name="Shift">The name of the shift, or an empty text for the whole day.</param>
/// <param name="Reason">Why the team refused or cancelled, or an empty text.</param>
public sealed record BookingUpdate(Guid CondoId, Guid UserId, string AreaName, DateOnly Date, string Shift, BookingOutcome Outcome, string Reason);

/// <summary>
///     Tells who booked an area, outside the site, what the team decided.
/// </summary>
/// <remarks>
///     Declared here and implemented by the conversation module. Telling is best effort and happens in the
///     background: the booking is already saved when this is called.
/// </remarks>
public interface IBookingUpdates
{
    void Tell(BookingUpdate update);
}
