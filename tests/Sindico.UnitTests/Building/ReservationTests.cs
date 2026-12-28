using Sindico.Building;
using Sindico.Building.Domain;

namespace Sindico.UnitTests.Building;

public class ReservationTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 8, 13, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Today = new(2026, 12, 8);
    private static readonly Guid Resident = Guid.NewGuid();
    private static readonly AreaShift Morning = AreaShift.Create("Manhã", "08:00", "12:00").Value!;
    private static readonly AreaShift Night = AreaShift.Create("Noite", "19:00", "23:00").Value!;

    private static CommonArea Area(BookingMode mode = BookingMode.Team, BookingPeriod period = BookingPeriod.Day, bool approval = true) =>
        CommonArea.Create("Salão", "", null, new BookingRules(mode, period, period == BookingPeriod.Shift ? [Morning, Night] : [], "https://portal.exemplo.test", "", approval), "", Now).Value!;

    private static Reservation Pending() => Reservation.Ask(Area(), Resident, Today.AddDays(3), null, null, Today, Now).Value!;

    [Fact]
    public void A_booking_of_the_whole_day_waits_for_the_team_when_the_area_asks_for_approval()
    {
        var area = Area();

        var booking = Reservation.Ask(area, Resident, Today, " Noite ", "  Aniversário. ", Today, Now).Value!;

        Assert.NotEqual(Guid.Empty, booking.Id);
        Assert.Equal((area.Id, Resident, Today, "", "", "Aniversário.", ReservationStatus.Pending, "", Now), (booking.AreaId, booking.UserId, booking.Date, booking.Shift, booking.ShiftHours, booking.Note, booking.Status, booking.Answer, booking.CreatedAt));
        Assert.True(booking.IsOpen);
        Assert.Null(booking.DecidedAt);
    }

    [Fact]
    public void A_booking_is_confirmed_at_once_when_the_area_does_not_ask_for_approval()
    {
        var booking = Reservation.Ask(Area(approval: false), Resident, Today.AddDays(1), null, null, Today, Now).Value!;

        Assert.Equal((ReservationStatus.Confirmed, true, ""), (booking.Status, booking.IsOpen, booking.Note));
    }

    [Fact]
    public void A_booking_by_shift_copies_the_name_and_the_hours_of_one_shift_of_the_area()
    {
        var area = Area(period: BookingPeriod.Shift);

        var booking = Reservation.Ask(area, Resident, Today.AddDays(2), " noite ", null, Today, Now).Value!;

        Assert.Equal(("Noite", "19:00-23:00"), (booking.Shift, booking.ShiftHours));
        Assert.Equal(ReservationErrors.ReservationShiftUnknown, Reservation.Ask(area, Resident, Today, "Tarde", null, Today, Now).Error);
        Assert.Equal(ReservationErrors.ReservationShiftUnknown, Reservation.Ask(area, Resident, Today, null, null, Today, Now).Error);
    }

    [Fact]
    public void Only_an_area_booked_with_the_team_takes_a_booking()
    {
        var removed = Area();
        removed.Remove(Now);

        Assert.Equal(ReservationErrors.ReservationNotHere, Reservation.Ask(Area(BookingMode.None), Resident, Today, null, null, Today, Now).Error);
        Assert.Equal(ReservationErrors.ReservationNotHere, Reservation.Ask(Area(BookingMode.Elsewhere), Resident, Today, null, null, Today, Now).Error);
        Assert.Equal(ReservationErrors.ReservationNotHere, Reservation.Ask(removed, Resident, Today, null, null, Today, Now).Error);
    }

    [Fact]
    public void The_day_is_today_or_ahead_up_to_the_limit_and_the_note_has_a_size()
    {
        var area = Area();

        Assert.Equal(ReservationErrors.ReservationDatePast, Reservation.Ask(area, Resident, Today.AddDays(-1), null, null, Today, Now).Error);
        Assert.True(Reservation.Ask(area, Resident, Today.AddDays(180), null, new string('a', 300), Today, Now).IsSuccess);
        Assert.Equal(ReservationErrors.ReservationDateTooFar, Reservation.Ask(area, Resident, Today.AddDays(181), null, null, Today, Now).Error);
        Assert.Equal(ReservationErrors.ReservationNoteTooLong, Reservation.Ask(area, Resident, Today, null, new string('a', 301), Today, Now).Error);
    }

    [Fact]
    public void The_team_confirms_only_what_waits()
    {
        var booking = Pending();

        Assert.Null(booking.Confirm(Now.AddHours(1)));

        Assert.Equal((ReservationStatus.Confirmed, Now.AddHours(1), true), (booking.Status, booking.DecidedAt, booking.IsOpen));
        Assert.Equal(ReservationErrors.ReservationClosed, booking.Confirm(Now.AddHours(2)));
        Assert.Equal(ReservationErrors.ReservationClosed, booking.Refuse("Tarde demais.", Now.AddHours(2)));
        Assert.Equal((ReservationStatus.Confirmed, Now.AddHours(1), ""), (booking.Status, booking.DecidedAt, booking.Answer));
    }

    [Fact]
    public void A_refusal_keeps_the_reason_and_frees_the_day()
    {
        var booking = Pending();

        Assert.Equal(ReservationErrors.ReservationNoteTooLong, booking.Refuse(new string('a', 301), Now.AddHours(1)));
        Assert.Equal(ReservationStatus.Pending, booking.Status);
        Assert.Null(booking.Refuse("  Dia de manutenção. ", Now.AddHours(1)));

        Assert.Equal((ReservationStatus.Refused, "Dia de manutenção.", Now.AddHours(1), false), (booking.Status, booking.Answer, booking.DecidedAt, booking.IsOpen));
        Assert.Equal(ReservationErrors.ReservationClosed, booking.Cancel(null, Now.AddHours(2), Today, false));
        Assert.Equal(ReservationErrors.ReservationClosed, booking.Confirm(Now.AddHours(2)));
    }

    [Fact]
    public void Who_booked_cancels_until_the_day_before_and_the_team_on_any_day()
    {
        var (onTheDay, late, byTeam) = (Pending(), Pending(), Pending());

        Assert.Equal(ReservationErrors.ReservationCancelTooLate, onTheDay.Cancel(null, Now, onTheDay.Date, false));
        Assert.Equal(ReservationErrors.ReservationCancelTooLate, late.Cancel(null, Now, late.Date.AddDays(1), false));
        Assert.True(onTheDay.IsOpen);
        Assert.Null(onTheDay.Cancel(null, Now, onTheDay.Date.AddDays(-1), false));
        Assert.Null(byTeam.Cancel(null, Now, byTeam.Date, true));
    }

    [Fact]
    public void A_booking_that_waits_or_is_confirmed_can_be_cancelled_once()
    {
        var (waiting, confirmed) = (Pending(), Pending());
        confirmed.Confirm(Now);

        Assert.Null(waiting.Cancel(null, Now.AddHours(1), Today, false));
        Assert.Null(confirmed.Cancel(" Obra. ", Now.AddHours(1), Today, true));

        Assert.Equal((ReservationStatus.Cancelled, "", false, Now.AddHours(1)), (waiting.Status, waiting.Answer, waiting.IsOpen, waiting.DecidedAt));
        Assert.Equal((ReservationStatus.Cancelled, "Obra."), (confirmed.Status, confirmed.Answer));
        Assert.Equal(ReservationErrors.ReservationClosed, waiting.Cancel(null, Now.AddHours(2), Today, false));
    }

    [Fact]
    public void The_approval_is_kept_only_for_a_booking_with_the_team()
    {
        Assert.False(new BookingRules(BookingMode.Team, BookingPeriod.Day, [], null, null, false).Checked().Value!.NeedsApproval);
        Assert.False(new BookingRules(BookingMode.Team, BookingPeriod.Shift, [Night], null, null, false).Checked().Value!.NeedsApproval);
        Assert.True(new BookingRules(BookingMode.Team, BookingPeriod.Day, [], null, null).Checked().Value!.NeedsApproval);
        Assert.True(new BookingRules(BookingMode.Elsewhere, BookingPeriod.Day, [], "https://p.test", null, false).Checked().Value!.NeedsApproval);
        Assert.True(Area().BookingNeedsApproval);
        Assert.False(Area(approval: false).BookingNeedsApproval);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public void A_booking_for_a_day_given_by_a_draw_waits_whatever_the_area_says_about_approval(bool approval)
    {
        var booking = Reservation.Ask(Area(approval: approval), Resident, Today.AddDays(1), null, null, Today, Now, inDraw: true).Value!;

        Assert.Equal((ReservationStatus.Pending, ReservationCause.None), (booking.Status, booking.Cause));
    }

    [Theory]
    [InlineData(ReservationCause.OtherConfirmed)]
    [InlineData(ReservationCause.NotDrawn)]
    public void A_booking_that_waits_gives_way_to_another_one_and_keeps_why(ReservationCause cause)
    {
        var booking = Pending();
        var later = Now.AddHours(1);

        var error = booking.GiveWay(cause, later);

        Assert.Null(error);
        Assert.Equal((ReservationStatus.Refused, cause, later, "", false), (booking.Status, booking.Cause, booking.DecidedAt, booking.Answer, booking.IsOpen));
    }

    [Fact]
    public void A_booking_that_does_not_wait_does_not_give_way()
    {
        var confirmed = Pending();
        confirmed.Confirm(Now);
        var cancelled = Pending();
        cancelled.Cancel(null, Now, Today, false);

        Assert.Equal(ReservationErrors.ReservationClosed, confirmed.GiveWay(ReservationCause.OtherConfirmed, Now.AddHours(1)));
        Assert.Equal(ReservationErrors.ReservationClosed, cancelled.GiveWay(ReservationCause.NotDrawn, Now.AddHours(1)));
        Assert.Equal((ReservationStatus.Confirmed, ReservationCause.None, Now), (confirmed.Status, confirmed.Cause, confirmed.DecidedAt));
        Assert.Equal((ReservationStatus.Cancelled, ReservationCause.None), (cancelled.Status, cancelled.Cause));
    }

    [Theory]
    [InlineData(null, true)]
    [InlineData(1, true)]
    [InlineData(31, true)]
    [InlineData(0, false)]
    [InlineData(-1, false)]
    [InlineData(32, false)]
    public void The_limit_of_bookings_in_a_month_goes_from_one_to_thirty_one_or_is_left_out(int? limit, bool accepted)
    {
        var rules = new BookingRules(BookingMode.Team, BookingPeriod.Day, [], "", "", true, limit).Checked();

        Assert.Equal(accepted, rules.IsSuccess);
        if (accepted) Assert.Equal(limit, rules.Value!.MaxPerMonth);
        else Assert.Equal(AreaErrors.BookingLimitInvalid, rules.Error);
    }

    [Fact]
    public void The_limit_of_bookings_in_a_month_is_kept_by_the_area_with_shifts_too_and_dropped_when_not_booked_here()
    {
        var byShift = CommonArea.Create("Salão", "", null, new BookingRules(BookingMode.Team, BookingPeriod.Shift, [Morning, Night], "", "", true, 2), "", Now).Value!;
        var elsewhere = CommonArea.Create("Piscina", "", null, new BookingRules(BookingMode.Elsewhere, BookingPeriod.Day, [], "https://portal.exemplo.test", "", true, 2), "", Now).Value!;

        Assert.Equal(2, byShift.BookingMaxPerMonth);
        Assert.Null(elsewhere.BookingMaxPerMonth);
        Assert.Null(Area().BookingMaxPerMonth);
    }

    [Fact]
    public void A_booking_ends_with_the_departure_of_who_booked_only_while_it_is_open()
    {
        var (pending, refused) = (Pending(), Pending());
        refused.Refuse("Sem vaga.", Now);
        var later = Now.AddHours(2);

        pending.EndWithDeparture(later);
        refused.EndWithDeparture(later);

        Assert.Equal((ReservationStatus.Cancelled, ReservationCause.PersonLeft, later, ""), (pending.Status, pending.Cause, pending.DecidedAt, pending.Answer));
        Assert.False(pending.IsOpen);
        Assert.Equal((ReservationStatus.Refused, ReservationCause.None, Now, "Sem vaga."), (refused.Status, refused.Cause, refused.DecidedAt, refused.Answer));
    }

    [Fact]
    public void What_happens_to_the_area_cancels_a_booking_that_stands_even_on_its_day_and_keeps_why()
    {
        var waiting = Reservation.Ask(Area(), Resident, Today, null, null, Today, Now).Value!;
        var confirmed = Reservation.Ask(Area(approval: false), Resident, Today, null, null, Today, Now).Value!;
        var later = Now.AddHours(2);

        Assert.Null(waiting.CancelFor(ReservationCause.AreaRemoved, null, later));
        Assert.Null(confirmed.CancelFor(ReservationCause.AreaRemoved, "  Obra. ", later));

        Assert.Equal((ReservationStatus.Cancelled, ReservationCause.AreaRemoved, "", later, false), (waiting.Status, waiting.Cause, waiting.Answer, waiting.DecidedAt, waiting.IsOpen));
        Assert.Equal((ReservationStatus.Cancelled, ReservationCause.AreaRemoved, "Obra."), (confirmed.Status, confirmed.Cause, confirmed.Answer));
    }

    [Fact]
    public void What_happens_to_the_area_does_not_touch_a_booking_already_closed_or_take_a_reason_too_long()
    {
        var refused = Pending();
        refused.Refuse("Sem vaga.", Now);
        var open = Pending();

        Assert.Equal(ReservationErrors.ReservationClosed, refused.CancelFor(ReservationCause.AreaRemoved, null, Now));
        Assert.Equal(ReservationErrors.ReservationNoteTooLong, open.CancelFor(ReservationCause.AreaRemoved, new string('a', Reservation.NoteMaxLength + 1), Now));

        Assert.Equal((ReservationStatus.Refused, ReservationCause.None, "Sem vaga."), (refused.Status, refused.Cause, refused.Answer));
        Assert.Equal((ReservationStatus.Pending, ReservationCause.None), (open.Status, open.Cause));
    }
}
