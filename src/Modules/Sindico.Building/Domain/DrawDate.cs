using Sindico.Common.Audit;
using Sindico.Common.Results;
using Sindico.Common.Tenancy;

namespace Sindico.Building.Domain;

/// <summary>
///     Represents a day on which an area is given by a draw among who asked, such as New Year's Eve.
/// </summary>
/// <remarks>
///     Until the draw is run, every booking asked for that day waits, whatever the area says about approval, and
///     the team cannot confirm one by hand. Running the draw picks one booking for the day, or one for each shift,
///     and the others are refused. After that the day is booked like any other.
/// </remarks>
public sealed class DrawDate : ITenantOwned, IChangeTracked
{
    public const int TitleMaxLength = 60;

    private DrawDate() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid AreaId { get; private set; }
    public DateOnly Date { get; private set; }

    /// <summary>
    ///     Gets what the day is, as the team names it.
    /// </summary>
    public string Title { get; private set; } = "";

    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset? DrawnAt { get; private set; }

    public bool IsOpen => DrawnAt is null;

    public static Result<DrawDate> Create(CommonArea area, DateOnly date, string? title, DateOnly today, DateTimeOffset now)
    {
        if (area.IsRemoved || area.Booking != BookingMode.Team) return ReservationErrors.ReservationNotHere;
        if (date < today) return ReservationErrors.ReservationDatePast;
        var text = (title ?? "").Trim();
        if (text.Length == 0) return ReservationErrors.DrawTitleRequired;
        if (text.Length > TitleMaxLength) return ReservationErrors.DrawTitleTooLong;
        return new DrawDate { Id = Guid.CreateVersion7(), AreaId = area.Id, Date = date, Title = text, CreatedAt = now };
    }

    /// <summary>
    ///     Picks who gets the day, or each shift of it, among the bookings that wait, and closes the draw.
    /// </summary>
    /// <param name="waiting">The bookings of this area and day that wait.</param>
    /// <param name="next">Gives a number from zero up to, and not including, the one it receives.</param>
    /// <returns>For each shift asked for, the booking drawn and the ones left out.</returns>
    public Result<IReadOnlyList<DrawResult>> Run(IEnumerable<Reservation> waiting, Func<int, int> next, DateTimeOffset now)
    {
        if (!IsOpen) return ReservationErrors.DrawAlreadyRun;
        var results = new List<DrawResult>();
        foreach (var slot in waiting.Where(r => r.Status == ReservationStatus.Pending).GroupBy(r => r.Shift).OrderBy(g => g.Key, StringComparer.Ordinal))
        {
            var entries = slot.OrderBy(r => r.CreatedAt).ThenBy(r => r.Id).ToList();
            var winner = entries[next(entries.Count)];
            winner.Confirm(now);
            var others = entries.Where(r => r != winner).ToList();
            foreach (var other in others) other.GiveWay(ReservationCause.NotDrawn, now);
            results.Add(new DrawResult(winner, others));
        }

        DrawnAt = now;
        return results;
    }
}

public sealed record DrawResult(Reservation Winner, IReadOnlyList<Reservation> Others);
