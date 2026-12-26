using Sindico.Building;
using Sindico.Building.Domain;

namespace Sindico.UnitTests.Building;

public class DrawDateTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 8, 13, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Today = new(2026, 12, 8);
    private static readonly DateOnly Eve = new(2026, 12, 31);
    private static readonly AreaShift Morning = AreaShift.Create("Manhã", "08:00", "12:00").Value!;
    private static readonly AreaShift Night = AreaShift.Create("Noite", "19:00", "23:00").Value!;

    private static CommonArea Area(BookingMode mode = BookingMode.Team, BookingPeriod period = BookingPeriod.Day) =>
        CommonArea.Create("Salão", "", null, new BookingRules(mode, period, period == BookingPeriod.Shift ? [Morning, Night] : [], "https://portal.exemplo.test", "", false), "", Now).Value!;

    private static Reservation Entry(CommonArea area, int minutes, string? shift = null) =>
        Reservation.Ask(area, Guid.NewGuid(), Eve, shift, null, Today, Now.AddMinutes(minutes), inDraw: true).Value!;

    [Fact]
    public void A_draw_date_keeps_the_area_the_day_and_the_trimmed_name_and_starts_open()
    {
        var area = Area();

        var draw = DrawDate.Create(area, Today, "  Réveillon ", Today, Now).Value!;

        Assert.NotEqual(Guid.Empty, draw.Id);
        Assert.Equal((area.Id, Today, "Réveillon", Now, true), (draw.AreaId, draw.Date, draw.Title, draw.CreatedAt, draw.IsOpen));
        Assert.Null(draw.DrawnAt);
    }

    [Fact]
    public void A_draw_date_is_refused_in_the_past_without_a_name_or_with_a_name_that_is_too_long()
    {
        Assert.Equal(ReservationErrors.ReservationDatePast, DrawDate.Create(Area(), Today.AddDays(-1), "Natal", Today, Now).Error);
        Assert.Equal(ReservationErrors.DrawTitleRequired, DrawDate.Create(Area(), Eve, "  ", Today, Now).Error);
        Assert.Equal(ReservationErrors.DrawTitleRequired, DrawDate.Create(Area(), Eve, null, Today, Now).Error);
        Assert.Equal(ReservationErrors.DrawTitleTooLong, DrawDate.Create(Area(), Eve, new string('a', 61), Today, Now).Error);
        Assert.True(DrawDate.Create(Area(), Eve, new string('a', 60), Today, Now).IsSuccess);
    }

    [Fact]
    public void A_draw_date_is_only_for_an_area_that_is_booked_with_the_team_and_was_not_removed()
    {
        var removed = Area();
        removed.Remove(Now);

        Assert.Equal(ReservationErrors.ReservationNotHere, DrawDate.Create(Area(BookingMode.None), Eve, "Natal", Today, Now).Error);
        Assert.Equal(ReservationErrors.ReservationNotHere, DrawDate.Create(Area(BookingMode.Elsewhere), Eve, "Natal", Today, Now).Error);
        Assert.Equal(ReservationErrors.ReservationNotHere, DrawDate.Create(removed, Eve, "Natal", Today, Now).Error);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(1)]
    [InlineData(2)]
    public void Running_the_draw_confirms_the_entry_picked_in_the_order_asked_and_refuses_the_others(int picked)
    {
        var area = Area();
        var draw = DrawDate.Create(area, Eve, "Réveillon", Today, Now).Value!;
        // Given out of order, so the order that counts is the one in which they were asked.
        Reservation[] entries = [Entry(area, 2), Entry(area, 0), Entry(area, 1)];
        var asked = entries.OrderBy(e => e.CreatedAt).ToList();
        var sizes = new List<int>();
        var later = Now.AddHours(2);

        var results = draw.Run(entries, size => { sizes.Add(size); return picked; }, later).Value!;

        var result = Assert.Single(results);
        Assert.Equal([3], sizes);
        Assert.Same(asked[picked], result.Winner);
        Assert.Equal((ReservationStatus.Confirmed, ReservationCause.None, later), (result.Winner.Status, result.Winner.Cause, result.Winner.DecidedAt));
        Assert.Equal(asked.Where(e => e != result.Winner), result.Others);
        Assert.All(result.Others, o => Assert.Equal((ReservationStatus.Refused, ReservationCause.NotDrawn, later, ""), (o.Status, o.Cause, o.DecidedAt, o.Answer)));
        Assert.Equal((false, later), (draw.IsOpen, draw.DrawnAt));
    }

    [Fact]
    public void Running_the_draw_picks_one_entry_for_each_shift_and_leaves_out_what_does_not_wait()
    {
        var area = Area(period: BookingPeriod.Shift);
        var draw = DrawDate.Create(area, Eve, "Réveillon", Today, Now).Value!;
        var (night1, night2, morning, gone) = (Entry(area, 0, "Noite"), Entry(area, 1, "Noite"), Entry(area, 2, "Manhã"), Entry(area, 3, "Manhã"));
        gone.Cancel(null, Now, gone.Date.AddDays(-1), false);

        var results = draw.Run([night1, night2, morning, gone], size => size - 1, Now).Value!;

        Assert.Equal(["Manhã", "Noite"], results.Select(r => r.Winner.Shift));
        Assert.Equal((morning, 0), (results[0].Winner, results[0].Others.Count));
        Assert.Equal((night2, night1), (results[1].Winner, Assert.Single(results[1].Others)));
        Assert.Equal(ReservationStatus.Cancelled, gone.Status);
    }

    [Fact]
    public void A_draw_with_nobody_waiting_closes_with_no_winner_and_is_not_run_twice()
    {
        var draw = DrawDate.Create(Area(), Eve, "Réveillon", Today, Now).Value!;

        var first = draw.Run([], _ => throw new InvalidOperationException("Nothing to pick."), Now);
        var second = draw.Run([], _ => 0, Now.AddHours(1));

        Assert.Empty(first.Value!);
        Assert.Equal(ReservationErrors.DrawAlreadyRun, second.Error);
        Assert.Equal(Now, draw.DrawnAt);
    }
}
