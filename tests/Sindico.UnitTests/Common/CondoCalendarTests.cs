using Sindico.Common.Time;
using Microsoft.Extensions.Time.Testing;

namespace Sindico.UnitTests.Common;

public class CondoCalendarTests
{
    [Fact]
    public void Late_evening_in_brasilia_is_still_the_same_day_even_if_utc_already_turned()
    {
        // 23:30 in Brasília = 02:30 UTC the next day
        var clock = new FakeTimeProvider(new DateTimeOffset(2026, 12, 7, 2, 30, 0, TimeSpan.Zero));

        Assert.Equal(new DateOnly(2026, 12, 6), CondoCalendar.Today(clock));
    }

    [Fact]
    public void After_midnight_in_brasilia_is_the_next_day()
    {
        Assert.Equal(new DateOnly(2026, 12, 7), CondoCalendar.DateOf(new DateTimeOffset(2026, 12, 7, 3, 0, 0, TimeSpan.Zero)));
        Assert.Equal(new DateOnly(2026, 12, 6), CondoCalendar.DateOf(new DateTimeOffset(2026, 12, 7, 2, 59, 59, TimeSpan.Zero)));
    }

    [Fact]
    public void The_zone_is_brasilia() =>
        Assert.Equal(TimeSpan.FromHours(-3), CondoCalendar.Zone.GetUtcOffset(new DateTime(2026, 7, 1)));
}
