using System.Globalization;
using Sindico.Common.Results;

namespace Sindico.Common.Time;

/// <summary>
///     Provides the error returned when the dates of a period cannot be used.
/// </summary>
public static class PeriodErrors
{
    public static readonly Error Invalid = new(
        "period.invalid", "Invalid period. Use from and to as YYYY-MM-DD, with at most one year between them and no date in the future.");
}

/// <summary>
///     Represents the days the numbers of a screen are counted over, from the first to the last, both included.
/// </summary>
/// <remarks>
///     The days are calendar dates in the condo time zone. A period never ends before it starts.
/// </remarks>
public sealed record Period
{
    public Period(DateOnly from, DateOnly to)
    {
        if (to < from) throw new ArgumentException("A period cannot end before it starts.", nameof(to));
        (From, To) = (from, to);
    }

    public DateOnly From { get; }
    public DateOnly To { get; }

    public int Days => To.DayNumber - From.DayNumber + 1;

    /// <summary>
    ///     Gets the instant the period starts at.
    /// </summary>
    public DateTimeOffset Start => CondoCalendar.StartOf(From);

    /// <summary>
    ///     Gets the instant the period ends at, which is the start of the day after the last one and is outside it.
    /// </summary>
    public DateTimeOffset End => CondoCalendar.StartOf(To.AddDays(1));

    /// <summary>
    ///     Gets a value indicating whether the period is made of whole calendar months.
    /// </summary>
    public bool IsWholeMonths => From.Day == 1 && To.AddDays(1).Day == 1;

    /// <summary>
    ///     Returns the calendar month that starts on <paramref name="first" />.
    /// </summary>
    public static Period MonthOf(DateOnly first)
    {
        var start = new DateOnly(first.Year, first.Month, 1);
        return new Period(start, start.AddMonths(1).AddDays(-1));
    }

    /// <summary>
    ///     Returns the last <paramref name="days" /> days up to <paramref name="today" />, which is included.
    /// </summary>
    public static Period Last(int days, DateOnly today) => new(today.AddDays(1 - days), today);

    /// <summary>
    ///     Reads the period asked for in an address.
    /// </summary>
    /// <param name="from">The first day as <c>YYYY-MM-DD</c>.</param>
    /// <param name="to">The last day as <c>YYYY-MM-DD</c>.</param>
    /// <param name="today">The current date in the condo time zone.</param>
    /// <param name="otherwise">The period used when neither date was given.</param>
    /// <returns>The period, or <see langword="null" /> when the dates cannot be used.</returns>
    /// <remarks>
    ///     Both dates come together. The period does not end in the future, does not end before it starts and takes
    ///     at most one year.
    /// </remarks>
    public static Period? Read(string? from, string? to, DateOnly today, Period otherwise)
    {
        if (string.IsNullOrEmpty(from) && string.IsNullOrEmpty(to)) return otherwise;
        if (!Day(from, out var first) || !Day(to, out var last)) return null;
        return last >= first && last <= today && last < first.AddYears(1) ? new Period(first, last) : null;
    }

    private static bool Day(string? text, out DateOnly day) =>
        DateOnly.TryParseExact(text, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out day);

    /// <summary>
    ///     Returns the period the numbers are compared with: the one that ends the day before this one starts.
    /// </summary>
    /// <remarks>
    ///     Whole months are compared with as many whole months before them, so November is compared with October
    ///     and not with thirty days that start on the second. Any other period is compared with the same number
    ///     of days.
    /// </remarks>
    public Period Previous()
    {
        if (!IsWholeMonths) return new Period(From.AddDays(-Days), From.AddDays(-1));
        var months = (To.Year - From.Year) * 12 + To.Month - From.Month + 1;
        return new Period(From.AddMonths(-months), From.AddDays(-1));
    }

    /// <summary>
    ///     Determines whether an instant falls inside the period.
    /// </summary>
    public bool Contains(DateTimeOffset instant) => instant >= Start && instant < End;

    public bool Contains(DateOnly day) => day >= From && day <= To;
}
