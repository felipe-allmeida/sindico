using Sindico.Common.Audit;
using Sindico.Common.Conversation;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Conversation.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Conversation.Endpoints.Conversations;

/// <param name="FileName">The name of the file the assistant sent, when it can be opened.</param>
/// <param name="IsImage">Whether that file is an image, shown in place.</param>
/// <param name="Outcome">How the ask ended, on the message of the person that ended it: <c>Answered</c>, <c>NoAnswer</c> or <c>RequestOpened</c>.</param>
/// <param name="Topic">What the ask was about, when it was recorded.</param>
/// <param name="RequestId">The request the message opened, when it was recorded.</param>
/// <param name="RequestNumber">The protocol number of that request, when it still exists in the condo.</param>
public sealed record ChatMessageResponse(
    Guid Id, bool FromPerson, string Text, int Files, DateTimeOffset At, string? FileName, bool IsImage, string? Outcome, string? Topic, Guid? RequestId,
    long? RequestNumber);

public sealed class GetConversation : IEndpoint
{
    /// <summary>
    ///     The most messages returned, the latest ones.
    /// </summary>
    public const int Listed = 300;

    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/conversations/{userId:guid}", Handle).RequirePermission(Permissions.ConversationsRead).WithTags("Conversations");

    /// <summary>
    ///     Returns what one person of the condo and the assistant wrote to each other, oldest first.
    /// </summary>
    /// <remarks>
    ///     The read is recorded when there is something to read and the person is not the reader. A message that
    ///     opened a request before the request was recorded on it has the result and no request to point to.
    /// </remarks>
    private static async Task<IResult> Handle(Guid userId, AppDbContext db, IAccessLog log, IRequestDesk desk, CancellationToken ct)
    {
        var latest = await db.Set<ChatMessage>().AsNoTracking()
            .Where(m => m.UserId == userId)
            .OrderByDescending(m => m.At)
            .Take(Listed)
            .Select(m => new { m.Id, m.FromPerson, m.Text, m.Files, m.At, FileName = m.FileKey == null ? null : m.FileName, IsImage = m.FileType != null && m.FileType.StartsWith("image/"), m.Outcome, m.Topic, m.RequestId })
            .ToListAsync(ct);
        if (latest.Count > 0) await log.RecordPersonAsync(AccessRecords.Conversation, userId, [AccessRecords.Messages], ct);
        latest.Reverse();
        var numbers = await desk.NumbersAsync([.. latest.Select(m => m.RequestId).OfType<Guid>().Distinct()], ct);
        return Results.Ok(latest.Select(m => new ChatMessageResponse(
            m.Id, m.FromPerson, m.Text, m.Files, m.At, m.FileName, m.IsImage,
            m.Outcome == ChatOutcome.None ? null : m.Outcome.ToString(), m.Topic?.ToString(), m.RequestId,
            m.RequestId is { } request && numbers.TryGetValue(request, out var number) ? number : null)));
    }
}
