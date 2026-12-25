using Sindico.Common.Audit;
using Sindico.Common.Endpoints;
using Sindico.Common.Results;
using Sindico.Common.Security;
using Sindico.Common.Time;
using Sindico.Conversation.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Conversation.Endpoints.Conversations;

/// <param name="LastAt">When the last message of the conversation was written, by the person or by the assistant.</param>
/// <param name="Asked">How many messages the person wrote.</param>
/// <param name="LastText">The last message the person wrote, empty when it had no text, such as an audio.</param>
/// <param name="LastOutcome">How the last ask that ended did: <c>Answered</c>, <c>NoAnswer</c> or <c>RequestOpened</c>; nothing when no ask ended yet.</param>
public sealed record ConversationResponse(Guid UserId, DateTimeOffset LastAt, int Asked, string LastText, string? LastOutcome);

/// <summary>
///     Represents the conversations the filters leave and what the filters are chosen by.
/// </summary>
/// <param name="Items">The conversations, the most recent first.</param>
/// <param name="NoAnswer">How many conversations of the condo have an ask the assistant could not answer, whatever the filters.</param>
/// <param name="Month">What the assistant settled in the current month, whatever the filters.</param>
public sealed record ConversationListResponse(IReadOnlyList<ConversationResponse> Items, int NoAnswer, AssistantMonthResponse Month);

/// <summary>
///     Represents how many asks ended in the current month, up to today, and how many of them the assistant
///     answered without the team.
/// </summary>
/// <remarks>
///     The asks are counted as in the summary of the conversations: each one once, by how it ended.
/// </remarks>
public sealed record AssistantMonthResponse(DateOnly From, DateOnly To, int Asks, int Answered);

public sealed class ListConversations : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/conversations", Handle).RequirePermission(Permissions.ConversationsRead).WithTags("Conversations");

    /// <summary>
    ///     Returns the people of the condo who talked to the assistant, the most recent conversation first, each with
    ///     the last message the person wrote and how the last ask ended.
    /// </summary>
    /// <remarks>
    ///     <c>outcome</c> leaves the conversations that have an ask ended that way, <c>NoAnswer</c> or
    ///     <c>RequestOpened</c>, whether or not it is the last one. <c>q</c> is searched in the name of the person, in
    ///     the label of a unit of the person and in the text of every message of the conversation, whatever the
    ///     capitals and the accents. The last messages are words of other people, so the read is recorded once for
    ///     the list.
    /// </remarks>
    private static async Task<IResult> Handle(
        string? outcome, string? q, AppDbContext db, IMemberDirectory members, IUnitDirectory units, IAccessLog log, TimeProvider clock,
        HttpContext http, CancellationToken ct)
    {
        ChatOutcome? wanted = null;
        if (!string.IsNullOrWhiteSpace(outcome))
        {
            if (!EnumName.TryParse<ChatOutcome>(outcome, out var named) || named is not (ChatOutcome.NoAnswer or ChatOutcome.RequestOpened))
                return ConversationErrors.UnknownOutcome.ToProblem(http);
            wanted = named;
        }

        var messages = db.Set<ChatMessage>().AsNoTracking();
        var all = await messages.GroupBy(m => m.UserId)
            .Select(g => new
            {
                UserId = g.Key, LastAt = g.Max(m => m.At), Asked = g.Count(m => m.FromPerson),
                NoAnswer = g.Count(m => m.Outcome == ChatOutcome.NoAnswer), RequestsOpened = g.Count(m => m.Outcome == ChatOutcome.RequestOpened),
            })
            .ToListAsync(ct);

        var rows = all.Where(r => wanted switch
        {
            ChatOutcome.NoAnswer => r.NoAnswer > 0,
            ChatOutcome.RequestOpened => r.RequestsOpened > 0,
            _ => true,
        });
        if (ConversationSearch.Clean(q) is { } text)
        {
            var pattern = ConversationSearch.Pattern(text);
            var wrote = await messages.Where(m => EF.Functions.Like(EF.Functions.Collate(m.Text, ConversationSearch.Loose), pattern, "\\"))
                .Select(m => m.UserId).Distinct().ToListAsync(ct);
            var named = (await members.NamesAsync([.. all.Select(r => r.UserId)], ct)).Where(n => ConversationSearch.Holds(n.Value, text)).Select(n => n.Key);
            var found = wrote.Concat(named).Concat(await units.PeopleOfUnitsLabelledAsync(text, ct)).ToHashSet();
            rows = rows.Where(r => found.Contains(r.UserId));
        }
        var listed = rows.OrderByDescending(r => r.LastAt).ThenBy(r => r.UserId).ToList();

        // The last message each person wrote and the last result each conversation had, one read for all of them.
        var written = (await messages
                .Where(m => m.FromPerson && m.At == messages.Where(o => o.UserId == m.UserId && o.FromPerson).Max(o => o.At))
                .Select(m => new { m.Id, m.UserId, m.Text }).ToListAsync(ct))
            .GroupBy(m => m.UserId).ToDictionary(g => g.Key, g => g.MaxBy(m => m.Id)!.Text);
        var ended = (await messages
                .Where(m => m.Outcome != ChatOutcome.None && m.At == messages.Where(o => o.UserId == m.UserId && o.Outcome != ChatOutcome.None).Max(o => o.At))
                .Select(m => new { m.Id, m.UserId, m.Outcome }).ToListAsync(ct))
            .GroupBy(m => m.UserId).ToDictionary(g => g.Key, g => g.MaxBy(m => m.Id)!.Outcome);

        var today = CondoCalendar.Today(clock);
        var month = new Period(new DateOnly(today.Year, today.Month, 1), today);
        var (start, end) = (month.Start, month.End);
        var tally = AskTally.Of((await messages.Where(m => m.FromPerson && m.At >= start && m.At < end && m.Outcome != ChatOutcome.None)
                .GroupBy(m => new { m.Outcome, m.Topic }).Select(g => new { g.Key.Outcome, g.Key.Topic, Count = g.Count() }).ToListAsync(ct))
            .Select(e => (e.Outcome, e.Topic, e.Count)));

        if (listed.Count > 0) await log.RecordListAsync(AccessRecords.ConversationList, listed.Select(r => r.UserId), [AccessRecords.Messages], ct);

        return Results.Ok(new ConversationListResponse(
            [.. listed.Select(r => new ConversationResponse(
                r.UserId, r.LastAt, r.Asked, written.GetValueOrDefault(r.UserId, ""), ended.TryGetValue(r.UserId, out var last) ? last.ToString() : null))],
            all.Count(r => r.NoAnswer > 0), new AssistantMonthResponse(month.From, month.To, tally.Total, tally.Answered)));
    }
}
