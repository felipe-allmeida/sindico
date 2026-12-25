using Sindico.Common.Time;

namespace Sindico.UnitTests.Common;

public class PeriodTests
{
    private static readonly DateOnly Today = new(2026, 12, 25);
    private static readonly Period Fallback = Period.MonthOf(Today);

    private static DateOnly Day(string text) => DateOnly.ParseExact(text, "yyyy-MM-dd");

    [Fact]
    public void Without_dates_the_period_is_the_one_the_screen_falls_back_to()
    {
        Assert.Same(Fallback, Period.Read(null, null, Today, Fallback));
        Assert.Same(Fallback, Period.Read("", "", Today, Fallback));
    }

    [Theory]
    [InlineData("2026-12-01", "2026-12-25", 25)]
    [InlineData("2026-12-25", "2026-12-25", 1)]
    [InlineData("2025-12-26", "2026-12-25", 365)]
    [InlineData("2024-01-01", "2024-12-31", 366)]
    public void Two_dates_in_order_up_to_today_and_within_a_year_are_a_period(string from, string to, int days)
    {
        var period = Period.Read(from, to, Today, Fallback);

        Assert.Equal((Day(from), Day(to), days), (period!.From, period.To, period.Days));
    }

    [Theory]
    // One date alone.
    [InlineData("2026-12-01", null)]
    [InlineData(null, "2026-12-01")]
    [InlineData("2026-12-01", "")]
    // The end before the start.
    [InlineData("2026-12-02", "2026-12-01")]
    // A day in the future.
    [InlineData("2026-12-01", "2026-12-26")]
    // More than one year.
    [InlineData("2025-12-25", "2026-12-25")]
    [InlineData("2020-01-01", "2026-01-01")]
    // Not a date written as YYYY-MM-DD.
    [InlineData("01/12/2026", "25/12/2026")]
    [InlineData("2026-12", "2026-12-25")]
    [InlineData("2026-12-01", "2026-02-30")]
    [InlineData("dezembro", "2026-12-25")]
    [InlineData("2026-12-01T00:00:00", "2026-12-25")]
    public void Dates_that_cannot_be_used_are_no_period(string? from, string? to)
    {
        Assert.Null(Period.Read(from, to, Today, Fallback));
    }

    [Fact]
    public void A_period_cannot_end_before_it_starts()
    {
        Assert.Throws<ArgumentException>(() => new Period(Today, Today.AddDays(-1)));
    }

    [Theory]
    [InlineData("2026-12-01", "2026-12-25", "2026-11-06", "2026-11-30")]
    [InlineData("2026-11-26", "2026-12-25", "2026-10-27", "2026-11-25")]
    [InlineData("2026-12-25", "2026-12-25", "2026-12-24", "2026-12-24")]
    // Whole months are compared with whole months, whatever their lengths.
    [InlineData("2026-11-01", "2026-11-30", "2026-10-01", "2026-10-31")]
    [InlineData("2026-03-01", "2026-03-31", "2026-02-01", "2026-02-28")]
    [InlineData("2026-09-01", "2026-11-30", "2026-06-01", "2026-08-31")]
    [InlineData("2026-01-01", "2026-12-31", "2025-01-01", "2025-12-31")]
    // A month that has not ended is not a whole month.
    [InlineData("2026-11-01", "2026-11-29", "2026-10-03", "2026-10-31")]
    [InlineData("2026-11-02", "2026-11-30", "2026-10-04", "2026-11-01")]
    public void The_period_before_ends_the_day_before_and_whole_months_compare_with_whole_months(string from, string to, string previousFrom, string previousTo)
    {
        var previous = new Period(Day(from), Day(to)).Previous();

        Assert.Equal((Day(previousFrom), Day(previousTo)), (previous.From, previous.To));
    }

    [Fact]
    public void A_month_and_the_last_days_are_built_from_a_day()
    {
        var month = Period.MonthOf(new DateOnly(2026, 2, 17));
        var last = Period.Last(30, Today);

        Assert.Equal((new DateOnly(2026, 2, 1), new DateOnly(2026, 2, 28), true), (month.From, month.To, month.IsWholeMonths));
        Assert.Equal((new DateOnly(2026, 11, 26), Today, 30, false), (last.From, last.To, last.Days, last.IsWholeMonths));
    }

    [Fact]
    public void A_period_holds_its_days_from_midnight_in_brasilia_and_nothing_else()
    {
        var period = new Period(new DateOnly(2026, 12, 1), new DateOnly(2026, 12, 2));
        var start = new DateTimeOffset(2026, 12, 1, 3, 0, 0, TimeSpan.Zero);
        var end = new DateTimeOffset(2026, 12, 3, 3, 0, 0, TimeSpan.Zero);

        Assert.Equal((start, end), (period.Start, period.End));
        Assert.Equal((false, true, true, false), (period.Contains(start.AddTicks(-1)), period.Contains(start), period.Contains(end.AddTicks(-1)), period.Contains(end)));
        Assert.Equal((false, true, true, false),
            (period.Contains(new DateOnly(2026, 11, 30)), period.Contains(new DateOnly(2026, 12, 1)), period.Contains(new DateOnly(2026, 12, 2)), period.Contains(new DateOnly(2026, 12, 3))));
    }
}
