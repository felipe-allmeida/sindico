using Sindico.Common.Audit;
using Sindico.Tickets.Domain;

namespace Sindico.UnitTests.Tickets;

public class TicketTimelineTests
{
    private static readonly DateTimeOffset Start = new(2026, 12, 7, 13, 0, 0, TimeSpan.Zero);
    private static readonly Guid Opener = Guid.CreateVersion7();
    private static readonly Guid Manager = Guid.CreateVersion7();

    private static TrailEntry Change(int minute, Guid? actor, string action, string source = "api", params (string Field, string? Before, string? After)[] fields) =>
        new(Start.AddMinutes(minute), actor, source, action, fields.ToDictionary(f => f.Field, f => new TrailField(f.Before, f.After)));

    private static TrailEntry Added(bool urgent = false, string source = "api") =>
        Change(0, Opener, TrailEntry.Added, source, ("Subject", null, "Vazamento"), ("Urgent", null, urgent ? "true" : "false"), ("ResolvedAt", null, null));

    [Fact]
    public void A_request_tells_its_events_in_order_each_with_who_did_it_and_when()
    {
        var events = TicketTimeline.From(
        [
            Change(40, Opener, TrailEntry.Modified, "api", ("Status", "3", "1"), ("ResolvedAt", "2026-12-07T13:30:00+00:00", null), ("LastActivityAt", "a", "b")),
            Change(30, Manager, TrailEntry.Modified, "api", ("Status", "2", "3"), ("ResolvedAt", null, "2026-12-07T13:30:00+00:00")),
            Change(10, Manager, TrailEntry.Modified, "api", ("Status", "1", "2"), ("FirstResponseAt", null, "2026-12-07T13:10:00+00:00")),
            Added(),
            Change(20, Manager, TrailEntry.Modified, "api", ("Urgent", "false", "true")),
            Change(25, Manager, TrailEntry.Modified, "api", ("Urgent", "true", "false")),
        ]);

        Assert.Equal(
        [
            new TicketEvent(TicketEventKind.Opened, Start, Opener, false),
            new TicketEvent(TicketEventKind.FirstResponse, Start.AddMinutes(10), Manager, false),
            new TicketEvent(TicketEventKind.MarkedUrgent, Start.AddMinutes(20), Manager, false),
            new TicketEvent(TicketEventKind.UnmarkedUrgent, Start.AddMinutes(25), Manager, false),
            new TicketEvent(TicketEventKind.Resolved, Start.AddMinutes(30), Manager, false),
            new TicketEvent(TicketEventKind.Reopened, Start.AddMinutes(40), Opener, false),
        ], events);
    }

    [Fact]
    public void An_urgent_request_opened_with_the_assistant_says_so_and_the_alert_has_no_author()
    {
        var events = TicketTimeline.From(
        [
            Added(urgent: true, source: TicketTimeline.ConversationSource),
            Change(1, Opener, TrailEntry.Modified, TicketTimeline.ConversationSource, ("AlertedAt", null, "2026-12-07T13:01:00+00:00")),
        ]);

        Assert.Equal(
        [
            new TicketEvent(TicketEventKind.OpenedUrgent, Start, Opener, true),
            new TicketEvent(TicketEventKind.TeamAlerted, Start.AddMinutes(1), null, false),
        ], events);
    }

    [Fact]
    public void A_change_that_is_no_event_is_left_out()
    {
        var events = TicketTimeline.From(
        [
            Change(5, Opener, TrailEntry.Modified, "api", ("LastActivityAt", "a", "b")),
            Change(6, Manager, TrailEntry.Modified, "api", ("FirstResponseAt", "a", "a"), ("Urgent", "true", "true"), ("AlertedAt", "a", "b"), ("ResolvedAt", "a", "b")),
            Change(7, Manager, TrailEntry.Deleted, "api", ("Urgent", "true", null), ("ResolvedAt", "a", null)),
        ]);

        Assert.Empty(events);
    }

    [Fact]
    public void A_second_answer_or_a_message_in_an_open_request_adds_no_event()
    {
        var events = TicketTimeline.From(
        [
            Added(),
            Change(10, Manager, TrailEntry.Modified, "api", ("FirstResponseAt", null, "x"), ("Status", "1", "2")),
            Change(20, Opener, TrailEntry.Modified, "api", ("Status", "2", "1"), ("LastActivityAt", "a", "b")),
            Change(30, Manager, TrailEntry.Modified, "api", ("Status", "1", "2"), ("LastActivityAt", "b", "c")),
        ]);

        Assert.Equal([TicketEventKind.Opened, TicketEventKind.FirstResponse], events.Select(e => e.Kind));
    }
}
