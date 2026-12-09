using Sindico.Common.Results;

namespace Sindico.Common.Conversation;

/// <summary>
///     Specifies how a day or a shift of an area stands for someone who wants to book it.
/// </summary>
public enum SlotState
{
    Free,
    /// <summary>
    ///     Someone asked for it and waits for the team, so another person can still ask.
    /// </summary>
    Asked,
    /// <summary>
    ///     It is given by a draw that was not run yet, so a request enters the draw.
    /// </summary>
    InDraw,
    Taken,
}

/// <summary>
///     Represents how one day of an area stands, or one of its shifts.
/// </summary>
/// <param name="Shift">The name of the shift, or an empty text when the booking takes the whole day.</param>
/// <param name="Draw">The name the team gave to the draw of the day, or an empty text.</param>
public sealed record BookingSlot(string Shift, SlotState State, string Draw = "");

/// <summary>
///     Represents a booking that was just asked for.
/// </summary>
/// <param name="Confirmed">Whether it was confirmed at once instead of waiting for the team.</param>
/// <param name="InDraw">Whether it waits for a draw.</param>
public sealed record AskedBooking(Guid Id, bool Confirmed, bool InDraw);

/// <summary>
///     Represents a booking a person holds or waits for, from today on.
/// </summary>
public sealed record HeldBooking(Guid Id, string AreaName, DateOnly Date, string Shift, bool Confirmed);

/// <summary>
///     Tells how a day of an area stands and asks for bookings on behalf of a person, for channels other than the site.
/// </summary>
/// <remarks>
///     Declared here and implemented by the building module, with the same rules as its endpoints. It never tells
///     who holds or asked for a day.
/// </remarks>
public interface IBookingDesk
{
    /// <summary>
    ///     Returns how a day of an area stands: one entry for the whole day, or one for each shift of the area.
    /// </summary>
    /// <returns>The entries, or none when the area does not exist or is not booked with the team.</returns>
    Task<IReadOnlyList<BookingSlot>> DayAsync(Guid areaId, DateOnly date, CancellationToken ct);

    /// <summary>
    ///     Asks for a booking of an area for a person.
    /// </summary>
    /// <param name="team">Whether the person is of the management team, which the monthly limit does not hold.</param>
    Task<Result<AskedBooking>> AskAsync(Guid userId, bool team, Guid areaId, DateOnly date, string? shift, string? note, CancellationToken ct);

    /// <summary>
    ///     Returns the bookings a person holds or waits for, from today on, the nearest first.
    /// </summary>
    Task<IReadOnlyList<HeldBooking>> MineAsync(Guid userId, CancellationToken ct);

    /// <summary>
    ///     Cancels a booking of the person. Who booked cancels only until the day before.
    /// </summary>
    /// <returns>The error that refuses it, or <see langword="null" /> when it was cancelled.</returns>
    Task<Error?> CancelAsync(Guid userId, bool team, Guid bookingId, CancellationToken ct);
}
