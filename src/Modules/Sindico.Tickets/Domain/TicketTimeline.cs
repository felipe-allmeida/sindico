using Sindico.Common.Audit;

namespace Sindico.Tickets.Domain;

/// <summary>
///     Specifies something that happened to a request, other than a message.
/// </summary>
public enum TicketEventKind
{
    Opened = 1,
    /// <summary>
    ///     Opened already marked as urgent.
    /// </summary>
    OpenedUrgent = 2,
    /// <summary>
    ///     The team was alerted by e-mail of the urgent request.
    /// </summary>
    TeamAlerted = 3,
    FirstResponse = 4,
    MarkedUrgent = 5,
    UnmarkedUrgent = 6,
    Resolved = 7,
    Reopened = 8,
}

/// <summary>
///     Represents one event of a request, with when it happened and who did it.
/// </summary>
/// <param name="ActorUserId">Who did it, or <see langword="null" /> when the system did.</param>
/// <param name="ThroughAssistant">Whether it was done in the conversation with the assistant, outside the site.</param>
public sealed record TicketEvent(TicketEventKind Kind, DateTimeOffset At, Guid? ActorUserId, bool ThroughAssistant);

/// <summary>
///     Reads the events of a request from the recorded changes of it.
/// </summary>
/// <remarks>
///     Nothing is kept twice: the change log already records every change of a request with its author and the
///     server clock, and the events are what those changes mean. Messages are left out, because the conversation
///     shows them.
/// </remarks>
public static class TicketTimeline
{
    /// <summary>
    ///     The name the audit gives to what the conversation with the assistant does.
    /// </summary>
    public const string ConversationSource = "conversation";

    /// <summary>
    ///     Returns the events the given changes of one request mean, from the oldest to the newest.
    /// </summary>
    public static IReadOnlyList<TicketEvent> From(IEnumerable<TrailEntry> changes)
    {
        var events = new List<TicketEvent>();
        foreach (var change in changes.OrderBy(c => c.At))
        {
            var assistant = change.Source == ConversationSource;
            void Add(TicketEventKind kind, bool bySystem = false) =>
                events.Add(new TicketEvent(kind, change.At, bySystem ? null : change.ActorUserId, assistant && !bySystem));

            if (change.Action == TrailEntry.Added)
            {
                Add(After(change, nameof(Ticket.Urgent)) == "true" ? TicketEventKind.OpenedUrgent : TicketEventKind.Opened);
                continue;
            }

            if (change.Action != TrailEntry.Modified) continue;
            if (Stamped(change, nameof(Ticket.FirstResponseAt))) Add(TicketEventKind.FirstResponse);
            if (change.Fields.TryGetValue(nameof(Ticket.Urgent), out var urgent) && urgent.Before != urgent.After)
                Add(urgent.After == "true" ? TicketEventKind.MarkedUrgent : TicketEventKind.UnmarkedUrgent);
            if (Stamped(change, nameof(Ticket.AlertedAt))) Add(TicketEventKind.TeamAlerted, bySystem: true);
            if (Stamped(change, nameof(Ticket.ResolvedAt))) Add(TicketEventKind.Resolved);
            if (change.Fields.TryGetValue(nameof(Ticket.ResolvedAt), out var resolved) && resolved is { Before: not null, After: null })
                Add(TicketEventKind.Reopened);
        }
        return events;
    }

    private static string? After(TrailEntry change, string field) => change.Fields.GetValueOrDefault(field)?.After;

    private static bool Stamped(TrailEntry change, string field) =>
        change.Fields.TryGetValue(field, out var value) && value is { Before: null, After: not null };
}
