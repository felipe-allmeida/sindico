using Sindico.Common.Endpoints;
using Sindico.Common.Files;
using Sindico.Common.Security;
using Sindico.Conversation.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Conversation.Endpoints.Conversations;

public sealed class DownloadChatFile : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/conversations/{userId:guid}/messages/{id:guid}/file", Handle).RequirePermission(Permissions.ConversationsRead).WithTags("Conversations");

    /// <summary>
    ///     Returns the file the assistant sent in one message of a conversation, such as a photo of a common area.
    /// </summary>
    /// <remarks>
    ///     The file is the one sent at the time, even when the photo or the notice it came from was removed later.
    /// </remarks>
    private static async Task<IResult> Handle(Guid userId, Guid id, AppDbContext db, IFileStore store, HttpContext http, CancellationToken ct)
    {
        var message = await db.Set<ChatMessage>().AsNoTracking().FirstOrDefaultAsync(m => m.Id == id && m.UserId == userId, ct);
        // The key starts with the condo, so a message never opens a file of another condo.
        var content = message?.FileKey is { } key && key.StartsWith($"{message.CondoId:N}/", StringComparison.Ordinal) ? store.OpenRead(key) : null;
        if (message is null || content is null) return Results.NotFound();

        http.Response.Headers.XContentTypeOptions = "nosniff";
        http.Response.Headers.CacheControl = "private, no-store";
        return Results.File(content, message.FileType!, message.FileName);
    }
}
