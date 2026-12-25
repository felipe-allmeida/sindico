using Sindico.Building;
using Sindico.Building.Domain;

namespace Sindico.UnitTests.Building;

public class AreaClosureTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 7, 13, 0, 0, TimeSpan.Zero);

    // The seventh of December of 2026 is a Monday.
    private static readonly DateOnly Today = new(2026, 12, 7);
    private static readonly Guid Area = Guid.NewGuid();

    private static AreaClosure Closed(int first, int last, string? reason = null) =>
        AreaClosure.Create(Area, Today.AddDays(first), Today.AddDays(last), reason, Today, Now).Value!;

    private static WeekHours EveryDay() =>
        WeekHours.Create(Enum.GetValues<DayOfWeek>().Select(d => new DayHours(d, new TimeOnly(9, 0), new TimeOnly(22, 0)))).Value!;

    [Fact]
    public void A_closure_goes_from_a_day_to_another_both_closed_with_the_reason_trimmed()
    {
        var closure = Closed(2, 4, "  Pintura ");

        Assert.NotEqual(Guid.Empty, closure.Id);
        Assert.Equal((Area, Today.AddDays(2), Today.AddDays(4), "Pintura", Now), (closure.AreaId, closure.FirstDay, closure.LastDay, closure.Reason, closure.CreatedAt));
        Assert.Equal([false, true, true, true, false], new[] { 1, 2, 3, 4, 5 }.Select(d => closure.Covers(Today.AddDays(d))));
        Assert.Equal("", Closed(0, 0).Reason);
    }

    [Theory]
    [InlineData(3, 2)]
    [InlineData(-3, -1)]
    public void A_closure_does_not_end_before_it_starts_or_before_today(int first, int last)
    {
        Assert.Equal(BuildingErrors.ClosureDaysInvalid, AreaClosure.Create(Area, Today.AddDays(first), Today.AddDays(last), null, Today, Now).Error);
    }

    [Fact]
    public void A_closure_that_started_before_today_can_still_be_changed_and_keeps_what_it_had_when_refused()
    {
        var closure = Closed(0, 5, "Obra");
        var later = Today.AddDays(3);

        Assert.Null(closure.Change(Today, Today.AddDays(9), "Obra maior", later));
        Assert.Equal(BuildingErrors.ClosureDaysInvalid, closure.Change(Today, Today.AddDays(2), "x", later));
        Assert.Equal(BuildingErrors.ClosureReasonTooLong, closure.Change(Today, Today.AddDays(9), new string('a', AreaClosure.ReasonMaxLength + 1), later));
        Assert.Null(closure.Change(Today, Today.AddDays(9), new string('a', AreaClosure.ReasonMaxLength), later));
        Assert.Equal((Today, Today.AddDays(9)), (closure.FirstDay, closure.LastDay));
    }

    [Fact]
    public void Reopening_ends_a_closure_that_started_on_the_day_before_and_leaves_nothing_of_one_that_had_not()
    {
        var going = Closed(0, 5);
        var ahead = Closed(2, 5);
        var later = Today.AddDays(2);

        Assert.True(going.Reopen(later));
        Assert.Equal((Today, Today.AddDays(1)), (going.FirstDay, going.LastDay));
        Assert.False(going.Covers(later));
        // One that starts today or later had not closed any day yet.
        Assert.False(ahead.Reopen(later));
        Assert.False(Closed(3, 5).Reopen(later));
    }

    [Fact]
    public void An_area_closed_for_a_while_is_closed_until_the_last_day_whatever_its_hours()
    {
        var area = CommonArea.Create("Salão", "", null, BookingRules.NotBooked, "", Now).Value!;
        area.ChangeHours(EveryDay());
        var closure = Closed(0, 3);
        var noon = Today.ToDateTime(new TimeOnly(12, 0));

        Assert.Equal(new AreaSituation(AreaState.ClosedUntil, Until: Today.AddDays(3)), area.SituationAt(noon, closure));
        Assert.Equal(new AreaSituation(AreaState.ClosedUntil, Until: Today.AddDays(3)), area.SituationAt(noon.AddDays(3), closure));
        // The day after the last one, and a closure still to come, leave the hours to say.
        Assert.Equal(new AreaSituation(AreaState.Open, new TimeOnly(22, 0)), area.SituationAt(noon.AddDays(4), closure));
        Assert.Equal(new AreaSituation(AreaState.Open, new TimeOnly(22, 0)), area.SituationAt(noon, Closed(1, 3)));
        Assert.Equal(new AreaSituation(AreaState.Open, new TimeOnly(22, 0)), area.SituationAt(noon));
    }

    [Fact]
    public void An_area_without_hours_misses_them_even_while_it_is_closed()
    {
        var area = CommonArea.Create("Salão", "Todos os dias", null, BookingRules.NotBooked, "", Now).Value!;

        Assert.Equal(new AreaSituation(AreaState.MissingHours), area.SituationAt(Today.ToDateTime(new TimeOnly(12, 0)), Closed(0, 3)));
    }
}
