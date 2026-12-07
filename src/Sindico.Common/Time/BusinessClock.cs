namespace Sindico.Common.Time;

/// <summary>
///     Counts time in business hours of the condo time zone.
/// </summary>
/// <remarks>
///     Business hours run from <see cref="Opens" /> to <see cref="Closes" />, Monday to Friday, in the Brasília time
///     zone. Holidays are not known yet and count as business days.
/// </remarks>
public static class BusinessClock
{
    public static readonly TimeOnly Opens = new(8, 0);
    public static readonly TimeOnly Closes = new(18, 0);

    /// <summary>
    ///     The longest duration that can be added, which keeps the day-by-day walk short.
    /// </summary>
    public static readonly TimeSpan MaxDuration = TimeSpan.FromHours(1000);

    private static readonly TimeSpan Day = Closes - Opens;

    public static bool IsBusinessDay(DateOnly date) => date.DayOfWeek is not (DayOfWeek.Saturday or DayOfWeek.Sunday);

    /// <summary>
    ///     Returns the instant at which the given amount of business time has passed since <paramref name="start" />.
    /// </summary>
    /// <param name="start">The instant the count starts at. Outside business hours, the count starts when they next open.</param>
    /// <param name="duration">The business time to add, from zero to <see cref="MaxDuration" />.</param>
    /// <returns>An instant inside business hours, in UTC.</returns>
    public static DateTimeOffset Add(DateTimeOffset start, TimeSpan duration)
    {
        if (duration < TimeSpan.Zero || duration > MaxDuration)
            throw new ArgumentOutOfRangeException(nameof(duration), duration, "The duration is negative or too long.");

        var local = TimeZoneInfo.ConvertTime(start, CondoCalendar.Zone).DateTime;
        var date = DateOnly.FromDateTime(local);
        var time = local.TimeOfDay;
        var remaining = duration;

        while (true)
        {
            if (!IsBusinessDay(date) || time >= Closes.ToTimeSpan())
            {
                date = date.AddDays(1);
                time = Opens.ToTimeSpan();
                continue;
            }

            if (time < Opens.ToTimeSpan()) time = Opens.ToTimeSpan();

            var left = Closes.ToTimeSpan() - time;
            if (remaining <= left)
                return ToInstant(date, time + remaining);

            remaining -= left;
            date = date.AddDays(1);
            time = Opens.ToTimeSpan();
        }
    }

    /// <summary>
    ///     Returns the business time between two instants, or zero when <paramref name="to" /> is not after
    ///     <paramref name="from" />.
    /// </summary>
    public static TimeSpan Between(DateTimeOffset from, DateTimeOffset to)
    {
        if (to <= from) return TimeSpan.Zero;

        var a = TimeZoneInfo.ConvertTime(from, CondoCalendar.Zone).DateTime;
        var b = TimeZoneInfo.ConvertTime(to, CondoCalendar.Zone).DateTime;
        var (first, last) = (DateOnly.FromDateTime(a), DateOnly.FromDateTime(b));

        var wholeDays = 0;
        for (var d = first.AddDays(1); d < last; d = d.AddDays(1))
            if (IsBusinessDay(d)) wholeDays++;

        if (first == last) return Inside(first, a.TimeOfDay, b.TimeOfDay);
        return Inside(first, a.TimeOfDay, Closes.ToTimeSpan()) + Day * wholeDays + Inside(last, Opens.ToTimeSpan(), b.TimeOfDay);
    }

    private static TimeSpan Inside(DateOnly date, TimeSpan from, TimeSpan to)
    {
        if (!IsBusinessDay(date)) return TimeSpan.Zero;
        var start = from < Opens.ToTimeSpan() ? Opens.ToTimeSpan() : from;
        var end = to > Closes.ToTimeSpan() ? Closes.ToTimeSpan() : to;
        return end > start ? end - start : TimeSpan.Zero;
    }

    private static DateTimeOffset ToInstant(DateOnly date, TimeSpan time)
    {
        var local = date.ToDateTime(TimeOnly.MinValue) + time;
        return new DateTimeOffset(TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(local, DateTimeKind.Unspecified), CondoCalendar.Zone), TimeSpan.Zero);
    }
}
