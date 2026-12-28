using Sindico.Common.Time;
using Sindico.Tickets.Domain;

namespace Sindico.UnitTests.Tickets;

public class TicketListTests
{
    [Fact]
    public void An_excerpt_is_the_start_of_the_message_in_one_line()
    {
        Assert.Equal("Tem água pingando na vaga 12.", TicketList.Excerpt("  Tem água\n\npingando \t na vaga 12.\r\n"));
        Assert.Equal("", TicketList.Excerpt(" \n "));
    }

    [Fact]
    public void A_long_message_is_cut_at_the_limit_and_ends_with_an_ellipsis()
    {
        var exact = new string('a', TicketList.ExcerptMaxLength);
        var cut = TicketList.Excerpt(exact + "b");

        Assert.Equal(exact, TicketList.Excerpt(exact));
        Assert.Equal(new string('a', TicketList.ExcerptMaxLength - 1) + "…", cut);
        Assert.Equal(TicketList.ExcerptMaxLength, cut.Length);
    }

    [Fact]
    public void A_cut_never_splits_a_character_nor_leaves_a_space_before_the_ellipsis()
    {
        var emoji = new string('a', TicketList.ExcerptMaxLength - 2) + "😀😀";
        var spaced = new string('a', TicketList.ExcerptMaxLength - 2) + " bcd";

        Assert.Equal(new string('a', TicketList.ExcerptMaxLength - 2) + "…", TicketList.Excerpt(emoji));
        Assert.Equal(new string('a', TicketList.ExcerptMaxLength - 2) + "…", TicketList.Excerpt(spaced));
    }

    [Theory]
    [InlineData("Paula Teixeira", "Paula")]
    [InlineData("  Bruno  ", "Bruno")]
    [InlineData("", "")]
    public void The_first_name_is_the_first_word_of_the_name(string name, string first) =>
        Assert.Equal(first, TicketList.FirstName(name));

    [Fact]
    public void A_list_goes_back_thirty_days_three_months_or_to_the_first_day_of_the_year_in_the_calendar_of_the_condo()
    {
        var today = new DateOnly(2026, 12, 25);

        Assert.Equal(CondoCalendar.StartOf(new DateOnly(2026, 11, 25)), TicketList.StartOf(OpenedWithin.Last30Days, today));
        Assert.Equal(CondoCalendar.StartOf(new DateOnly(2026, 9, 25)), TicketList.StartOf(OpenedWithin.Last3Months, today));
        Assert.Equal(CondoCalendar.StartOf(new DateOnly(2026, 1, 1)), TicketList.StartOf(OpenedWithin.ThisYear, today));
        Assert.Equal(new DateTimeOffset(2026, 1, 1, 3, 0, 0, TimeSpan.Zero), TicketList.StartOf(OpenedWithin.ThisYear, today));
    }
}
