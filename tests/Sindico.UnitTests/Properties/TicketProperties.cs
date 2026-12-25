using Sindico.Common.Time;
using Sindico.Tickets.Domain;
using FsCheck.Xunit;

namespace Sindico.UnitTests.Properties;

public class TicketProperties
{
    private static readonly DateTimeOffset Origin = new(2026, 1, 1, 0, 0, 0, TimeSpan.Zero);

    /// <summary>
    ///     Builds an instant within about four years of the origin, at minute precision.
    /// </summary>
    private static DateTimeOffset Instant(uint minutes) => Origin.AddMinutes(minutes % 2_000_000);

    private static TimeSpan Duration(ushort minutes) => TimeSpan.FromMinutes(minutes % 6000);

    /// <summary>
    ///     Verifies that a deadline is never before the start and always falls inside business hours.
    /// </summary>
    [Property]
    public bool A_deadline_is_never_before_the_start_and_falls_in_business_hours(uint start, ushort minutes)
    {
        var from = Instant(start);
        var due = BusinessClock.Add(from, Duration(minutes));
        var local = TimeZoneInfo.ConvertTime(due, CondoCalendar.Zone);
        var time = TimeOnly.FromTimeSpan(local.TimeOfDay);

        return due >= from
               && BusinessClock.IsBusinessDay(DateOnly.FromDateTime(local.DateTime))
               && time >= BusinessClock.Opens && time <= BusinessClock.Closes;
    }

    /// <summary>
    ///     Verifies that the business time between a start and its deadline is exactly the time that was added.
    /// </summary>
    [Property]
    public bool The_business_time_up_to_a_deadline_is_the_time_added(uint start, ushort minutes)
    {
        var from = Instant(start);
        var duration = Duration(minutes);

        return BusinessClock.Between(from, BusinessClock.Add(from, duration)) == duration;
    }

    [Property]
    public bool A_later_start_or_a_longer_time_never_gives_an_earlier_deadline(uint start, ushort delay, ushort minutes, ushort extra)
    {
        var from = Instant(start);
        var due = BusinessClock.Add(from, Duration(minutes));

        return BusinessClock.Add(from.AddMinutes(delay), Duration(minutes)) >= due
               && BusinessClock.Add(from, Duration(minutes) + Duration(extra)) >= due;
    }

    [Property]
    public bool Business_time_between_instants_adds_up_and_never_exceeds_the_wall_clock(uint a, ushort toB, ushort toC)
    {
        var first = Instant(a);
        var second = first.AddMinutes(toB);
        var third = second.AddMinutes(toC);

        return BusinessClock.Between(first, third) == BusinessClock.Between(first, second) + BusinessClock.Between(second, third)
               && BusinessClock.Between(first, third) <= third - first;
    }

    /// <summary>
    ///     Verifies that, for any sequence of messages and resolutions, the first response is stamped once, by the
    ///     first team message, and never changes afterwards.
    /// </summary>
    [Property]
    public bool The_first_response_is_stamped_once_and_never_moves(uint start, byte[] steps)
    {
        var now = Instant(start);
        var ticket = Ticket.Open(Guid.CreateVersion7(), "x", "Other", now).Value!;
        var due = ticket.ResponseDueAt;
        DateTimeOffset? expected = null;

        foreach (var step in steps ?? [])
        {
            now = now.AddMinutes(step);
            switch (step % 3)
            {
                case 0: ticket.RegisterMessage(MessageOrigin.Team, now); expected ??= now; break;
                case 1: ticket.RegisterMessage(MessageOrigin.Person, now); break;
                default: ticket.Resolve(now); break;
            }

            if (ticket.FirstResponseAt != expected || ticket.ResponseDueAt != due) return false;
            if ((ticket.Status == TicketStatus.Resolved) != (ticket.ResolvedAt is not null)) return false;
        }

        return true;
    }

    /// <summary>
    ///     Verifies that the counts of a summary add up to the requests opened and the percent stays within 0 and 100.
    /// </summary>
    [Property]
    public bool A_summary_accounts_for_every_request(uint start, byte[] answersAfterMinutes, ushort readAfter)
    {
        var opened = Instant(start);
        var tickets = (answersAfterMinutes ?? []).Select(minutes =>
        {
            var t = Ticket.Open(Guid.CreateVersion7(), "x", "Other", opened).Value!;
            if (minutes % 2 == 0) t.RegisterMessage(MessageOrigin.Team, opened.AddMinutes(minutes * 4));
            return t;
        }).ToList();

        var s = ResponseSummary.Of(tickets, opened.AddMinutes(readAfter));

        return s.Opened == tickets.Count
               && s.OnTime + s.Late + s.Running + s.Overdue == s.Opened
               && (s.Running == 0 || s.Overdue == 0)
               && s.OnTimePercent is null or (>= 0 and <= 100);
    }

    /// <summary>
    ///     Verifies that the excerpt of any message fits the limit, stays in one line and starts as the message does.
    /// </summary>
    [Property]
    public bool An_excerpt_fits_the_limit_in_one_line_and_starts_as_the_message(string? body)
    {
        var text = body ?? "";
        var excerpt = TicketList.Excerpt(text);
        var line = string.Join(' ', text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));

        return excerpt.Length <= TicketList.ExcerptMaxLength
               && !excerpt.Any(c => c is '\n' or '\r' or '\t')
               && (excerpt == line || (excerpt.EndsWith('…') && line.StartsWith(excerpt[..^1], StringComparison.Ordinal)));
    }

    /// <summary>
    ///     Verifies that a list never goes back to after today, and that a wider time never starts later within a year.
    /// </summary>
    [Property]
    public bool A_list_never_goes_back_to_after_today(ushort day)
    {
        var today = new DateOnly(2026, 1, 1).AddDays(day % 3650);
        var limit = CondoCalendar.StartOf(today);

        return Enum.GetValues<OpenedWithin>().All(w => TicketList.StartOf(w, today) <= limit)
               && TicketList.StartOf(OpenedWithin.Last3Months, today) <= TicketList.StartOf(OpenedWithin.Last30Days, today);
    }
}
