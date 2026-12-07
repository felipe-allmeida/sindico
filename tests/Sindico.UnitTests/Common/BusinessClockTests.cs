using Sindico.Common.Time;

namespace Sindico.UnitTests.Common;

public class BusinessClockTests
{
    /// <summary>
    ///     Builds an instant from a Brasília wall-clock time. 7 December 2026 is a Monday.
    /// </summary>
    private static DateTimeOffset At(int day, int hour, int minute = 0) =>
        new(2026, 12, day, hour, minute, 0, TimeSpan.FromHours(-3));

    private static readonly TimeSpan FourHours = TimeSpan.FromHours(4);

    [Fact]
    public void Inside_the_day_the_time_is_simply_added()
    {
        Assert.Equal(At(7, 14), BusinessClock.Add(At(7, 10), FourHours));
    }

    [Fact]
    public void The_result_is_in_utc()
    {
        Assert.Equal(TimeSpan.Zero, BusinessClock.Add(At(7, 10), FourHours).Offset);
    }

    [Fact]
    public void Time_that_does_not_fit_today_continues_tomorrow_morning()
    {
        Assert.Equal(At(8, 9, 30), BusinessClock.Add(At(7, 15, 30), FourHours));
    }

    [Fact]
    public void Ending_exactly_at_closing_time_stays_on_the_same_day()
    {
        Assert.Equal(At(7, 18), BusinessClock.Add(At(7, 14), FourHours));
    }

    [Fact]
    public void Before_opening_the_count_starts_at_opening()
    {
        Assert.Equal(At(7, 12), BusinessClock.Add(At(7, 6, 15), FourHours));
    }

    [Fact]
    public void At_or_after_closing_the_count_starts_the_next_morning()
    {
        Assert.Equal(At(8, 12), BusinessClock.Add(At(7, 18), FourHours));
        Assert.Equal(At(8, 12), BusinessClock.Add(At(7, 22, 40), FourHours));
    }

    [Fact]
    public void Friday_afternoon_continues_on_Monday()
    {
        Assert.Equal(At(14, 10), BusinessClock.Add(At(11, 16), FourHours));
    }

    [Fact]
    public void The_weekend_does_not_count()
    {
        Assert.Equal(At(14, 12), BusinessClock.Add(At(12, 11), FourHours));
        Assert.Equal(At(14, 12), BusinessClock.Add(At(13, 23, 59), FourHours));
    }

    [Fact]
    public void Zero_time_gives_the_next_business_instant()
    {
        Assert.Equal(At(7, 10), BusinessClock.Add(At(7, 10), TimeSpan.Zero));
        Assert.Equal(At(14, 8), BusinessClock.Add(At(12, 11), TimeSpan.Zero));
        Assert.Equal(At(7, 8), BusinessClock.Add(At(7, 7), TimeSpan.Zero));
    }

    [Fact]
    public void Several_days_are_walked_one_by_one()
    {
        Assert.Equal(At(9, 13), BusinessClock.Add(At(7, 8), TimeSpan.FromHours(25)));
    }

    [Fact]
    public void Negative_or_huge_durations_are_rejected()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => BusinessClock.Add(At(7, 10), TimeSpan.FromTicks(-1)));
        Assert.Throws<ArgumentOutOfRangeException>(() => BusinessClock.Add(At(7, 10), BusinessClock.MaxDuration + TimeSpan.FromTicks(1)));
        Assert.Equal(TimeSpan.Zero, BusinessClock.Add(At(7, 10), BusinessClock.MaxDuration).Offset);
    }

    [Fact]
    public void Business_days_are_Monday_to_Friday()
    {
        var days = Enumerable.Range(7, 7).Select(d => BusinessClock.IsBusinessDay(new DateOnly(2026, 12, d)));

        Assert.Equal([true, true, true, true, true, false, false], days);
    }

    [Fact]
    public void Between_counts_only_business_time()
    {
        Assert.Equal(TimeSpan.FromHours(3), BusinessClock.Between(At(7, 10), At(7, 13)));
        Assert.Equal(TimeSpan.FromHours(2), BusinessClock.Between(At(7, 6), At(7, 10)));
        Assert.Equal(TimeSpan.FromHours(1), BusinessClock.Between(At(7, 17), At(7, 23)));
        Assert.Equal(TimeSpan.FromHours(3), BusinessClock.Between(At(7, 16), At(8, 9)));
        Assert.Equal(TimeSpan.FromHours(4), BusinessClock.Between(At(11, 16), At(14, 10)));
        Assert.Equal(TimeSpan.FromHours(23), BusinessClock.Between(At(7, 16), At(10, 9)));
        Assert.Equal(TimeSpan.Zero, BusinessClock.Between(At(12, 9), At(13, 17)));
        Assert.Equal(TimeSpan.FromHours(10), BusinessClock.Between(At(7, 0), At(8, 0)));
    }

    [Fact]
    public void Between_is_zero_when_the_end_is_not_after_the_start()
    {
        Assert.Equal(TimeSpan.Zero, BusinessClock.Between(At(7, 10), At(7, 10)));
        Assert.Equal(TimeSpan.Zero, BusinessClock.Between(At(7, 13), At(7, 10)));
    }

    [Fact]
    public void Start_of_a_date_is_midnight_in_Brasilia()
    {
        Assert.Equal(new DateTimeOffset(2026, 12, 1, 3, 0, 0, TimeSpan.Zero), CondoCalendar.StartOf(new DateOnly(2026, 12, 1)));
    }
}
