using Sindico.Building;
using Sindico.Building.Domain;
using Sindico.Common.Time;

namespace Sindico.UnitTests.Building;

public class WeekHoursTests
{
    // The seventh of December of 2026 is a Monday.
    private static DateTime Monday(int hour, int minute = 0) => new(2026, 12, 7, hour, minute, 0);

    private static DayHours Day(DayOfWeek day, string opens, string closes) => DayHours.Create(day.ToString(), opens, closes).Value!;

    private static WeekHours Week(params DayHours[] days) => WeekHours.Create(days).Value!;

    private static readonly WeekHours Pool = Week(Day(DayOfWeek.Monday, "09:00", "22:00"), Day(DayOfWeek.Wednesday, "09:00", "22:00"));
    private static readonly WeekHours Bar = Week(Day(DayOfWeek.Friday, "19:00", "01:00"), Day(DayOfWeek.Saturday, "18:00", "23:00"));

    [Fact]
    public void An_area_without_hours_by_day_misses_its_hours_and_opens_on_any_date()
    {
        Assert.True(WeekHours.None.IsEmpty);
        Assert.Equal(new AreaSituation(AreaState.MissingHours), AreaSituation.Of(WeekHours.None, Monday(10)));
        Assert.True(WeekHours.None.OpensOn(new DateOnly(2026, 12, 8)));
    }

    [Fact]
    public void Before_the_opening_time_the_area_opens_later_at_that_time()
    {
        Assert.Equal(new AreaSituation(AreaState.OpensLater, new TimeOnly(9, 0)), AreaSituation.Of(Pool, Monday(8, 59)));
    }

    [Theory]
    [InlineData(9, 0)]
    [InlineData(15, 30)]
    [InlineData(21, 59)]
    public void From_the_opening_time_until_the_closing_time_the_area_is_open_until_it_closes(int hour, int minute)
    {
        Assert.Equal(new AreaSituation(AreaState.Open, new TimeOnly(22, 0)), AreaSituation.Of(Pool, Monday(hour, minute)));
    }

    [Theory]
    [InlineData(22, 0)]
    [InlineData(23, 59)]
    public void From_the_closing_time_on_the_area_is_closed_for_the_day(int hour, int minute)
    {
        Assert.Equal(new AreaSituation(AreaState.ClosedToday), AreaSituation.Of(Pool, Monday(hour, minute)));
    }

    [Fact]
    public void On_a_day_of_the_week_that_is_not_told_the_area_is_closed_and_takes_no_booking()
    {
        var tuesday = Monday(10).AddDays(1);

        Assert.Equal(new AreaSituation(AreaState.ClosedToday), AreaSituation.Of(Pool, tuesday));
        Assert.Null(Pool.On(DayOfWeek.Tuesday));
        Assert.False(Pool.OpensOn(DateOnly.FromDateTime(tuesday)));
        Assert.True(Pool.OpensOn(new DateOnly(2026, 12, 7)));
    }

    [Fact]
    public void A_night_that_runs_past_midnight_is_still_open_on_the_next_day_until_it_closes()
    {
        var friday = Monday(0).AddDays(4);
        var saturday = friday.AddDays(1);

        Assert.True(Bar.On(DayOfWeek.Friday)!.PastMidnight);
        Assert.Equal(new AreaSituation(AreaState.OpensLater, new TimeOnly(19, 0)), AreaSituation.Of(Bar, friday.AddHours(18)));
        Assert.Equal(new AreaSituation(AreaState.Open, new TimeOnly(1, 0)), AreaSituation.Of(Bar, friday.AddHours(23).AddMinutes(30)));
        Assert.Equal(new AreaSituation(AreaState.Open, new TimeOnly(1, 0)), AreaSituation.Of(Bar, saturday.AddMinutes(59)));
        Assert.Equal(new AreaSituation(AreaState.OpensLater, new TimeOnly(18, 0)), AreaSituation.Of(Bar, saturday.AddHours(1)));
    }

    [Fact]
    public void A_night_that_runs_past_midnight_ends_on_a_day_the_area_does_not_open()
    {
        var night = Week(Day(DayOfWeek.Monday, "20:00", "02:00"));
        var tuesday = Monday(0).AddDays(1);

        Assert.Equal(new AreaSituation(AreaState.Open, new TimeOnly(2, 0)), AreaSituation.Of(night, tuesday.AddHours(1)));
        Assert.Equal(new AreaSituation(AreaState.ClosedToday), AreaSituation.Of(night, tuesday.AddHours(2)));
    }

    [Fact]
    public void A_day_that_opens_and_closes_at_the_same_time_is_open_the_whole_day()
    {
        var always = Week(Day(DayOfWeek.Monday, "00:00", "00:00"));

        Assert.Equal(new AreaSituation(AreaState.Open, new TimeOnly(0, 0)), AreaSituation.Of(always, Monday(0)));
        Assert.Equal(new AreaSituation(AreaState.Open, new TimeOnly(0, 0)), AreaSituation.Of(always, Monday(23, 59)));
    }

    [Fact]
    public void The_time_is_the_one_at_the_building_and_not_the_one_of_the_server()
    {
        // 00:30 in UTC on Tuesday is 21:30 on Monday in São Paulo.
        var instant = new DateTimeOffset(2026, 12, 8, 0, 30, 0, TimeSpan.Zero);
        var area = CommonArea.Create("Piscina", "", null, BookingRules.NotBooked, "", instant).Value!;
        area.ChangeHours(Pool);

        Assert.Equal(new AreaSituation(AreaState.Open, new TimeOnly(22, 0)), area.SituationAt(CondoCalendar.ClockAt(instant)));
        Assert.Equal(new AreaSituation(AreaState.ClosedToday), area.SituationAt(CondoCalendar.ClockAt(instant.AddHours(1))));
    }

    [Fact]
    public void The_days_come_from_monday_to_sunday_and_are_kept_as_they_were_told()
    {
        var week = Week(Day(DayOfWeek.Sunday, "10:00", "18:00"), Day(DayOfWeek.Monday, "09:00", "22:00"));

        Assert.Equal([DayOfWeek.Monday, DayOfWeek.Sunday], week.Days.Select(d => d.Day));
        Assert.Equal("Monday|09:00|22:00\nSunday|10:00|18:00", week.Stored);
        Assert.Equal(week.Days, WeekHours.Parse(week.Stored).Days);
        Assert.True(WeekHours.Parse("").IsEmpty);
        Assert.True(week.Stored.Length <= WeekHours.StoredMaxLength);
    }

    [Theory]
    [InlineData(null, "09:00", "22:00")]
    [InlineData("Segunda", "09:00", "22:00")]
    [InlineData("1", "09:00", "22:00")]
    [InlineData("Monday", "9h", "22:00")]
    [InlineData("Monday", "09:00", "25:00")]
    [InlineData("Monday", "09:00", null)]
    public void A_day_needs_its_name_and_both_times(string? day, string? opens, string? closes)
    {
        Assert.Equal(BuildingErrors.AreaHoursInvalid, DayHours.Create(day, opens, closes).Error);
    }

    [Fact]
    public void A_day_of_the_week_comes_only_once()
    {
        var twice = WeekHours.Create([Day(DayOfWeek.Monday, "09:00", "12:00"), Day(DayOfWeek.Monday, "14:00", "18:00")]);

        Assert.Equal(BuildingErrors.AreaHoursInvalid, twice.Error);
    }

    [Fact]
    public void A_booking_is_refused_on_a_day_the_area_does_not_open()
    {
        var now = new DateTimeOffset(2026, 12, 7, 13, 0, 0, TimeSpan.Zero);
        var today = new DateOnly(2026, 12, 7);
        var area = CommonArea.Create("Salão", "", null, new BookingRules(BookingMode.Team, BookingPeriod.Day, [], "", "", true), "", now).Value!;
        area.ChangeHours(Pool);

        Assert.Equal(ReservationErrors.ReservationDayClosed, Reservation.Ask(area, Guid.NewGuid(), today.AddDays(1), null, null, today, now).Error);
        Assert.True(Reservation.Ask(area, Guid.NewGuid(), today.AddDays(2), null, null, today, now).IsSuccess);
    }
}
