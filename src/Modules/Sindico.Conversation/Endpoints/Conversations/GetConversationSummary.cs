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

public sealed record UnansweredResponse(Guid UserId, string Text, DateTimeOffset At);

/// <param name="People">How many people wrote to the assistant in the period.</param>
/// <param name="Answered">How many questions the assistant answered from what the building registered.</param>
/// <param name="NoAnswer">How many questions found nothing registered.</param>
/// <param name="RequestsOpened">How many messages ended in a request for the team.</param>
/// <param name="Unanswered">The latest questions that found nothing, newest first.</param>
public sealed record ConversationSummaryResponse(
    int Days, int People, int Messages, int Answered, int NoAnswer, int RequestsOpened, IReadOnlyList<UnansweredResponse> Unanswered);

public sealed class GetConversationSummary : IEndpoint
{
    public const int Days = 30;
    public const int ListedUnanswered = 8;

    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/conversations/summary", Handle).RequirePermission(Permissions.TicketsHandle).WithTags("Conversations");

    /// <summary>
    ///     Returns how the assistant was used in the last days: who wrote, what it settled alone and what it could
    ///     not answer.
    /// </summary>
    /// <remarks>
    ///     The questions listed are words of other people, so the read is recorded once for the list.
    /// </remarks>
    private static async Task<IResult> Handle(AppDbContext db, TimeProvider clock, IAccessLog log, CancellationToken ct)
    {
        var from = clock.GetUtcNow().AddDays(-Days);
        var written = db.Set<ChatMessage>().AsNoTracking().Where(m => m.FromPerson && m.At >= from);
        var counts = await written.GroupBy(m => m.Outcome).Select(g => new { Outcome = g.Key, Count = g.Count() }).ToListAsync(ct);
        var people = await written.Select(m => m.UserId).Distinct().CountAsync(ct);
        var unanswered = await written.Where(m => m.Outcome == ChatOutcome.NoAnswer && m.Text != "")
            .OrderByDescending(m => m.At).Take(ListedUnanswered)
            .Select(m => new UnansweredResponse(m.UserId, m.Text, m.At)).ToListAsync(ct);

        await log.RecordListAsync(AccessRecords.ConversationSummary, unanswered.Select(u => u.UserId), [AccessRecords.Questions], ct);

        int Of(ChatOutcome outcome) => counts.FirstOrDefault(c => c.Outcome == outcome)?.Count ?? 0;
        return Results.Ok(new ConversationSummaryResponse(
            Days, people, counts.Sum(c => c.Count), Of(ChatOutcome.Answered), Of(ChatOutcome.NoAnswer), Of(ChatOutcome.RequestOpened), unanswered));
    }
}
