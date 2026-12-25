using Sindico.Common.Audit;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Conversation.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Conversation.Endpoints.Conversations;

/// <param name="Id">The message that holds the question.</param>
public sealed record UnansweredResponse(Guid Id, Guid UserId, string Text, DateTimeOffset At);

/// <param name="Topic">The name of the topic, or <c>Other</c> for what was answered before the topic was recorded.</param>
public sealed record TopicCountResponse(string Topic, int Count);

/// <param name="People">How many people wrote to the assistant in the period.</param>
/// <param name="Messages">How many messages those people wrote.</param>
/// <param name="Answered">How many asks the assistant answered without the team.</param>
/// <param name="NoAnswer">How many asks found nothing registered.</param>
/// <param name="RequestsOpened">How many asks ended in a request for the team.</param>
/// <param name="Unanswered">The latest questions that found nothing, newest first.</param>
/// <param name="Asks">How many asks ended in the period, each counted once.</param>
/// <param name="AnsweredByTopic">What the answered asks were about, always the same topics in the same order.</param>
public sealed record ConversationSummaryResponse(
    int Days, int People, int Messages, int Answered, int NoAnswer, int RequestsOpened, IReadOnlyList<UnansweredResponse> Unanswered,
    int Asks, IReadOnlyList<TopicCountResponse> AnsweredByTopic);

public sealed class GetConversationSummary : IEndpoint
{
    public const int Days = 30;
    public const int ListedUnanswered = 8;

    /// <summary>
    ///     The name given to the asks answered before the topic was recorded.
    /// </summary>
    public const string OtherTopic = "Other";

    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/conversations/summary", Handle).RequirePermission(Permissions.TicketsHandle).WithTags("Conversations");

    /// <summary>
    ///     Returns how the assistant was used in the last days: who wrote, what it settled alone and what it could
    ///     not answer.
    /// </summary>
    /// <remarks>
    ///     An ask is counted once, by how it ended, however many messages it took. A greeting, the options and an ask
    ///     still going on are not counted. The questions listed are words of other people, so the read is recorded
    ///     once for the list.
    /// </remarks>
    private static async Task<IResult> Handle(AppDbContext db, TimeProvider clock, IAccessLog log, CancellationToken ct)
    {
        var from = clock.GetUtcNow().AddDays(-Days);
        var written = db.Set<ChatMessage>().AsNoTracking().Where(m => m.FromPerson && m.At >= from);
        var ended = await written.Where(m => m.Outcome != ChatOutcome.None)
            .GroupBy(m => new { m.Outcome, m.Topic }).Select(g => new { g.Key.Outcome, g.Key.Topic, Count = g.Count() }).ToListAsync(ct);
        var messages = await written.CountAsync(ct);
        var people = await written.Select(m => m.UserId).Distinct().CountAsync(ct);
        var unanswered = await written.Where(m => m.Outcome == ChatOutcome.NoAnswer && m.Text != "")
            .OrderByDescending(m => m.At).Take(ListedUnanswered)
            .Select(m => new UnansweredResponse(m.Id, m.UserId, m.Text, m.At)).ToListAsync(ct);

        await log.RecordListAsync(AccessRecords.ConversationSummary, unanswered.Select(u => u.UserId), [AccessRecords.Questions], ct);

        var tally = AskTally.Of(ended.Select(e => (e.Outcome, e.Topic, e.Count)));
        return Results.Ok(new ConversationSummaryResponse(
            Days, people, messages, tally.Answered, tally.NoAnswer, tally.RequestsOpened, unanswered, tally.Total,
            [
                new(nameof(ChatTopic.BuildingQuestion), tally.BuildingQuestions), new(nameof(ChatTopic.Booking), tally.Bookings),
                new(nameof(ChatTopic.DocumentsAndNotices), tally.DocumentsAndNotices), new(OtherTopic, tally.Other),
            ]));
    }
}
