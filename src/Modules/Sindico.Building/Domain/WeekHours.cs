using System.Globalization;
using Sindico.Common.Results;

namespace Sindico.Building.Domain;

/// <summary>
///     Represents the hours an area is open on one day of the week, such as Monday from 09:00 to 22:00.
/// </summary>
/// <remarks>
///     A closing time that is not after the opening time is on the next day: from 19:00 to 01:00 runs past
///     midnight, and from 00:00 to 00:00 is the whole day.
/// </remarks>
public sealed record DayHours(DayOfWeek Day, TimeOnly Opens, TimeOnly Closes)
{
    private const string Format = "HH:mm";

    public string OpensText => Opens.ToString(Format, CultureInfo.InvariantCulture);
    public string ClosesText => Closes.ToString(Format, CultureInfo.InvariantCulture);

    /// <summary>
    ///     Gets whether the area closes on the day after the one it opened on.
    /// </summary>
    public bool PastMidnight => Closes <= Opens;

    public static Result<DayHours> Create(string? day, string? opens, string? closes)
    {
        if (!EnumName.TryParse<DayOfWeek>(day, out var weekday)) return BuildingErrors.AreaHoursInvalid;
        if (!TimeOnly.TryParseExact(opens, Format, CultureInfo.InvariantCulture, DateTimeStyles.None, out var from)) return BuildingErrors.AreaHoursInvalid;
        if (!TimeOnly.TryParseExact(closes, Format, CultureInfo.InvariantCulture, DateTimeStyles.None, out var to)) return BuildingErrors.AreaHoursInvalid;
        return new DayHours(weekday, from, to);
    }
}

/// <summary>
///     Represents the hours of an area day by day. A day of the week that is not here is a day the area is closed.
/// </summary>
/// <remarks>
///     An area with no day at all has not had its hours told yet, which is different from being closed every day.
/// </remarks>
public sealed class WeekHours
{
    /// <summary>
    ///     The longest text the hours of a week are kept as: seven lines of a day, an opening and a closing time.
    /// </summary>
    public const int StoredMaxLength = 200;

    public static readonly WeekHours None = new([]);

    private static readonly DayOfWeek[] Order =
        [DayOfWeek.Monday, DayOfWeek.Tuesday, DayOfWeek.Wednesday, DayOfWeek.Thursday, DayOfWeek.Friday, DayOfWeek.Saturday, DayOfWeek.Sunday];

    private WeekHours(IReadOnlyList<DayHours> days) => Days = days;

    /// <summary>
    ///     Gets the days the area opens, from Monday to Sunday.
    /// </summary>
    public IReadOnlyList<DayHours> Days { get; }

    public bool IsEmpty => Days.Count == 0;

    /// <summary>
    ///     Gets the hours as they are kept, one day per line, each as the day, the opening and the closing time split by a bar.
    /// </summary>
    public string Stored => string.Join('\n', Days.Select(d => $"{d.Day}|{d.OpensText}|{d.ClosesText}"));

    /// <summary>
    ///     Returns the hours of a week from the days given, or the error when a day comes twice.
    /// </summary>
    public static Result<WeekHours> Create(IEnumerable<DayHours> days)
    {
        var list = days.ToList();
        if (list.Select(d => d.Day).Distinct().Count() != list.Count) return BuildingErrors.AreaHoursInvalid;
        return new WeekHours([.. list.OrderBy(d => Array.IndexOf(Order, d.Day))]);
    }

    /// <summary>
    ///     Reads the hours back from the text they are kept as.
    /// </summary>
    public static WeekHours Parse(string stored) =>
        Create(stored.Split('\n', StringSplitOptions.RemoveEmptyEntries).Select(line => line.Split('|')).Select(p => DayHours.Create(p[0], p[1], p[2]).Value!)).Value!;

    /// <summary>
    ///     Returns the hours of a day of the week, or <see langword="null" /> when the area is closed on it.
    /// </summary>
    public DayHours? On(DayOfWeek day) => Days.FirstOrDefault(d => d.Day == day);

    /// <summary>
    ///     Returns whether the area opens on a date. An area without hours told is taken as open every day.
    /// </summary>
    public bool OpensOn(DateOnly date) => IsEmpty || On(date.DayOfWeek) is not null;
}

/// <summary>
///     Tells how an area stands at a moment.
/// </summary>
public enum AreaState
{
    /// <summary>
    ///     The hours of the area were not told day by day yet.
    /// </summary>
    MissingHours,
    Open,

    /// <summary>
    ///     It is closed now and opens later on the same day.
    /// </summary>
    OpensLater,

    /// <summary>
    ///     It does not open on this day, or it already closed.
    /// </summary>
    ClosedToday,

    /// <summary>
    ///     It is closed for a while, whatever its hours, until a day.
    /// </summary>
    ClosedUntil,
}

/// <summary>
///     Represents how an area stands at a moment, with the time that ends it when there is one.
/// </summary>
/// <param name="At">When open, the time it closes; when it opens later, the time it opens.</param>
/// <param name="Until">When closed for a while, the last day it is closed.</param>
public sealed record AreaSituation(AreaState State, TimeOnly? At = null, DateOnly? Until = null)
{
    /// <summary>
    ///     Returns how an area with these hours stands at a moment of the clock of the building.
    /// </summary>
    /// <param name="now">The date and the time at the building, not in UTC.</param>
    /// <remarks>
    ///     The night that started the day before comes first: an area open from 19:00 to 01:00 on Friday is still
    ///     open at 00:30 on Saturday, whatever the hours of Saturday.
    /// </remarks>
    /// <param name="closedUntil">The last day of the closure that holds on the day of <paramref name="now" />, when there is one.</param>
    public static AreaSituation Of(WeekHours hours, DateTime now, DateOnly? closedUntil = null)
    {
        // The hours that are missing come first: they are what the team still has to tell, closed or not.
        if (hours.IsEmpty) return new AreaSituation(AreaState.MissingHours);
        if (closedUntil is { } last) return new AreaSituation(AreaState.ClosedUntil, Until: last);
        var time = TimeOnly.FromDateTime(now);
        if (hours.On(now.AddDays(-1).DayOfWeek) is { PastMidnight: true } before && time < before.Closes) return new AreaSituation(AreaState.Open, before.Closes);
        if (hours.On(now.DayOfWeek) is not { } today) return new AreaSituation(AreaState.ClosedToday);
        if (time < today.Opens) return new AreaSituation(AreaState.OpensLater, today.Opens);
        return today.PastMidnight || time < today.Closes ? new AreaSituation(AreaState.Open, today.Closes) : new AreaSituation(AreaState.ClosedToday);
    }
}
