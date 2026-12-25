using System.Globalization;
using Sindico.Common.Time;
using FsCheck.Xunit;

namespace Sindico.UnitTests.Properties;

public class PeriodProperties
{
    private static readonly DateOnly Origin = new(2020, 1, 1);

    /// <summary>
    ///     Builds a day within about eleven years of the origin.
    /// </summary>
    private static DateOnly Day(ushort days) => Origin.AddDays(days % 4000);

    private static Period Of(ushort start, ushort length) => new(Day(start), Day(start).AddDays(length % 400));

    private static string Text(DateOnly day) => day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    /// <summary>
    ///     Verifies that the period before ends the day before, so the two never share a day nor leave one between them.
    /// </summary>
    [Property]
    public bool The_period_before_ends_the_day_before_this_one_starts(ushort start, ushort length)
    {
        var period = Of(start, length);
        var previous = period.Previous();

        return previous.To == period.From.AddDays(-1) && previous.From <= previous.To && previous.End == period.Start;
    }

    /// <summary>
    ///     Verifies that the period before has the same number of days, unless both are whole months.
    /// </summary>
    [Property]
    public bool The_period_before_has_the_same_days_or_is_made_of_as_many_whole_months(ushort start, ushort length)
    {
        var period = Of(start, length);
        var previous = period.Previous();

        return period.IsWholeMonths
            ? previous.IsWholeMonths && Months(previous) == Months(period)
            : previous.Days == period.Days;
    }

    private static int Months(Period period) => (period.To.Year - period.From.Year) * 12 + period.To.Month - period.From.Month + 1;

    /// <summary>
    ///     Verifies that any calendar month is compared with the calendar month before it.
    /// </summary>
    [Property]
    public bool A_month_is_compared_with_the_month_before(ushort day)
    {
        var month = Period.MonthOf(Day(day));

        return month.Previous() == Period.MonthOf(month.From.AddDays(-1));
    }

    /// <summary>
    ///     Verifies that a period read from an address never ends in the future, never ends before it starts and
    ///     never takes more than a year, and that the dates it was read from are the ones it holds.
    /// </summary>
    [Property]
    public bool A_period_that_was_read_is_in_order_ends_by_today_and_takes_at_most_a_year(ushort from, ushort to, ushort today)
    {
        var (first, last, now) = (Day(from), Day(to), Day(today));

        var period = Period.Read(Text(first), Text(last), now, Period.MonthOf(now));

        var usable = first <= last && last <= now && last < first.AddYears(1);
        return period is null ? !usable : usable && period.From == first && period.To == last && period.Days is >= 1 and <= 366;
    }

    /// <summary>
    ///     Verifies that every instant of a day of the period is inside it and that the days around it are outside.
    /// </summary>
    [Property]
    public bool A_period_holds_exactly_the_instants_of_its_days(ushort start, ushort length, uint minutes)
    {
        var period = Of(start, length);
        var instant = period.Start.AddDays(-2).AddMinutes(minutes % ((period.Days + 4) * 1440));

        return period.Contains(instant) == period.Contains(CondoCalendar.DateOf(instant));
    }

    /// <summary>
    ///     Verifies that the last days up to today end today and count as many days as asked.
    /// </summary>
    [Property]
    public bool The_last_days_end_today_and_count_what_was_asked(ushort today, byte days)
    {
        var period = Period.Last(days % 366 + 1, Day(today));

        return period.To == Day(today) && period.Days == days % 366 + 1;
    }
}
