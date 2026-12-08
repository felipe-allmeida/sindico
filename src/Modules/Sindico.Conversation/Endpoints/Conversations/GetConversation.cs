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
public sealed record ChatMessageResponse(Guid Id, bool FromPerson, string Text, int Files, DateTimeOffset At, string? FileName, bool IsImage);

public sealed class GetConversation : IEndpoint
{
    /// <summary>
    ///     The most messages returned, the latest ones.
    /// </summary>
    public const int Listed = 300;

    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/conversations/{userId:guid}", Handle).RequirePermission(Permissions.TicketsHandle).WithTags("Conversations");

    /// <summary>
    ///     Returns what one person of the condo and the assistant wrote to each other, oldest first.
    /// </summary>
    private static async Task<IResult> Handle(Guid userId, AppDbContext db, CancellationToken ct)
    {
        var latest = await db.Set<ChatMessage>().AsNoTracking()
            .Where(m => m.UserId == userId)
            .OrderByDescending(m => m.At)
            .Take(Listed)
            .Select(m => new ChatMessageResponse(m.Id, m.FromPerson, m.Text, m.Files, m.At, m.FileKey == null ? null : m.FileName, m.FileType != null && m.FileType.StartsWith("image/")))
            .ToListAsync(ct);
        latest.Reverse();
        return Results.Ok(latest);
    }
}
