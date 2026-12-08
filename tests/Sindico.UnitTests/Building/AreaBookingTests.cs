using Sindico.Building;
using Sindico.Building.Domain;

namespace Sindico.UnitTests.Building;

public class AreaBookingTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 8, 13, 0, 0, TimeSpan.Zero);
    private static readonly AreaShift Morning = AreaShift.Create("Manhã", "08:00", "12:00").Value!;
    private static readonly AreaShift Night = AreaShift.Create("Noite", "19:00", "23:00").Value!;

    private static BookingRules Team(BookingPeriod period, params AreaShift[] shifts) => new(BookingMode.Team, period, shifts, "https://sobra.test", " Fale com a equipe. ");

    [Fact]
    public void A_shift_takes_a_name_and_an_end_after_its_start()
    {
        var shift = AreaShift.Create("  Noite ", "19:00", "23:30").Value!;

        Assert.Equal(("Noite", new TimeOnly(19, 0), new TimeOnly(23, 30), "19:00", "23:30"), (shift.Name, shift.Start, shift.End, shift.StartText, shift.EndText));
        Assert.True(AreaShift.Create(new string('a', 30), "08:00", "08:01").IsSuccess);
        foreach (var (name, start, end) in new (string?, string?, string?)[]
        {
            (null, "08:00", "12:00"), (" ", "08:00", "12:00"), (new string('a', 31), "08:00", "12:00"), ("Ma|nhã", "08:00", "12:00"), ("Ma\nnhã", "08:00", "12:00"),
            ("Manhã", "8h", "12:00"), ("Manhã", null, "12:00"), ("Manhã", "08:00", "meio-dia"), ("Manhã", "08:00", null), ("Manhã", "12:00", "12:00"), ("Manhã", "12:00", "08:00"),
        })
            Assert.Equal(BuildingErrors.AreaShiftInvalid, AreaShift.Create(name, start, end).Error);
    }

    [Fact]
    public void An_area_that_is_not_booked_keeps_nothing_about_booking()
    {
        var rules = new BookingRules(BookingMode.None, BookingPeriod.Shift, [Morning], "nem é endereço", new string('a', 900)).Checked().Value!;

        Assert.Same(BookingRules.NotBooked, rules);
        Assert.Equal((BookingMode.None, BookingPeriod.Day, 0, null, null), (rules.Mode, rules.Period, rules.Shifts.Count, rules.Link, rules.Notes));
    }

    [Fact]
    public void A_booking_with_the_team_takes_the_day_or_shifts_in_the_order_of_the_clock()
    {
        var day = Team(BookingPeriod.Day, Morning).Checked().Value!;
        var shifts = Team(BookingPeriod.Shift, Night, Morning).Checked().Value!;

        Assert.Equal((BookingMode.Team, BookingPeriod.Day, 0, "", "Fale com a equipe."), (day.Mode, day.Period, day.Shifts.Count, day.Link, day.Notes));
        Assert.Equal((BookingMode.Team, BookingPeriod.Shift, "", "Fale com a equipe."), (shifts.Mode, shifts.Period, shifts.Link, shifts.Notes));
        Assert.Equal([Morning, Night], shifts.Shifts);
    }

    [Fact]
    public void Shifts_are_required_have_a_limit_and_a_name_of_their_own()
    {
        var four = Enumerable.Range(1, 4).Select(i => AreaShift.Create($"Turno {i}", $"0{i}:00", $"0{i}:30").Value!).ToArray();

        Assert.Equal(BuildingErrors.AreaShiftsRequired, Team(BookingPeriod.Shift).Checked().Error);
        Assert.True(Team(BookingPeriod.Shift, four).Checked().IsSuccess);
        Assert.Equal(BuildingErrors.TooManyShifts, Team(BookingPeriod.Shift, [.. four, Night]).Checked().Error);
        Assert.Equal(BuildingErrors.AreaShiftInvalid, Team(BookingPeriod.Shift, Morning, AreaShift.Create("MANHÃ", "13:00", "14:00").Value!).Checked().Error);
    }

    [Fact]
    public void A_booking_made_elsewhere_takes_an_address_or_instructions_and_no_period()
    {
        var both = new BookingRules(BookingMode.Elsewhere, BookingPeriod.Shift, [Morning], " https://portal.exemplo.test/reservas ", " Entre com o CPF. ").Checked().Value!;

        Assert.Equal((BookingMode.Elsewhere, BookingPeriod.Day, 0, "https://portal.exemplo.test/reservas", "Entre com o CPF."), (both.Mode, both.Period, both.Shifts.Count, both.Link, both.Notes));
        Assert.Equal("", new BookingRules(BookingMode.Elsewhere, BookingPeriod.Day, [], "http://portal.exemplo.test", null).Checked().Value!.Notes);
        Assert.Equal("", new BookingRules(BookingMode.Elsewhere, BookingPeriod.Day, [], null, "No aplicativo da administradora.").Checked().Value!.Link);
        Assert.Equal(BuildingErrors.BookingPlaceRequired, new BookingRules(BookingMode.Elsewhere, BookingPeriod.Day, [], " ", " ").Checked().Error);
        Assert.Equal(BuildingErrors.BookingPlaceRequired, new BookingRules(BookingMode.Elsewhere, BookingPeriod.Day, [], null, null).Checked().Error);
        foreach (var link in new[] { "portal.exemplo.test", "ftp://portal.exemplo.test", "javascript:alert(1)", "https://p.test/" + new string('a', 300) })
            Assert.Equal(BuildingErrors.BookingLinkInvalid, new BookingRules(BookingMode.Elsewhere, BookingPeriod.Day, [], link, "Algo.").Checked().Error);
        Assert.True(new BookingRules(BookingMode.Elsewhere, BookingPeriod.Day, [], "https://p.test/" + new string('a', 285), null).Checked().IsSuccess);
    }

    [Fact]
    public void The_instructions_have_a_size_in_both_ways_of_booking()
    {
        foreach (var mode in new[] { BookingMode.Team, BookingMode.Elsewhere })
        {
            Assert.True(new BookingRules(mode, BookingPeriod.Day, [], null, new string('a', 500)).Checked().IsSuccess);
            Assert.Equal(BuildingErrors.BookingNotesTooLong, new BookingRules(mode, BookingPeriod.Day, [], null, new string('a', 501)).Checked().Error);
        }
    }

    [Fact]
    public void An_area_keeps_how_it_is_booked_and_gives_the_shifts_back()
    {
        var area = CommonArea.Create("Salão de festas", "", null, Team(BookingPeriod.Shift, Night, Morning), "", Now).Value!;

        Assert.Equal((BookingMode.Team, BookingPeriod.Shift, true, "", "Fale com a equipe."), (area.Booking, area.BookingPeriod, area.NeedsBooking, area.BookingLink, area.BookingNotes));
        Assert.Equal("Manhã|08:00|12:00\nNoite|19:00|23:00", area.ShiftList);
        Assert.Equal([Morning, Night], area.Shifts);

        Assert.Equal(BuildingErrors.AreaShiftsRequired, area.Change("Outro nome", "", null, Team(BookingPeriod.Shift), ""));
        Assert.Equal(("Salão de festas", BookingPeriod.Shift), (area.Name, area.BookingPeriod));

        Assert.Null(area.Change("Salão", "", null, new BookingRules(BookingMode.Elsewhere, BookingPeriod.Day, [], "https://portal.exemplo.test", null), ""));
        Assert.Equal((BookingMode.Elsewhere, BookingPeriod.Day, true, "https://portal.exemplo.test", "", ""), (area.Booking, area.BookingPeriod, area.NeedsBooking, area.BookingLink, area.BookingNotes, area.ShiftList));
        Assert.Empty(area.Shifts);
    }

    [Fact]
    public void The_old_yes_or_no_still_says_whether_the_team_books_the_area()
    {
        var booked = CommonArea.Create("Churrasqueira", "", null, true, "", Now).Value!;
        var free = CommonArea.Create("Academia", "", null, false, "", Now).Value!;

        Assert.Equal((BookingMode.Team, true, BookingPeriod.Day), (booked.Booking, booked.NeedsBooking, booked.BookingPeriod));
        Assert.Equal((BookingMode.None, false), (free.Booking, free.NeedsBooking));
        Assert.Null(booked.Change("Churrasqueira", "", null, false, ""));
        Assert.Null(free.Change("Academia", "", null, true, ""));
        Assert.Equal((BookingMode.None, BookingMode.Team), (booked.Booking, free.Booking));
    }
}
