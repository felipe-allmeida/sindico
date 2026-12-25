using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Conversation.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Conversation.Endpoints.Conversations;

/// <param name="Asked">How many messages the person wrote in the period kept.</param>
public sealed record ConversationResponse(Guid UserId, DateTimeOffset LastAt, int Asked);

public sealed class ListConversations : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/conversations", Handle).RequirePermission(Permissions.ConversationsRead).WithTags("Conversations");

    /// <summary>
    ///     Returns the people of the condo who talked to the assistant, the most recent conversation first.
    /// </summary>
    private static async Task<IResult> Handle(AppDbContext db, CancellationToken ct)
    {
        var rows = await db.Set<ChatMessage>().AsNoTracking()
            .GroupBy(m => m.UserId)
            .Select(g => new { UserId = g.Key, LastAt = g.Max(m => m.At), Asked = g.Count(m => m.FromPerson) })
            .OrderByDescending(r => r.LastAt)
            .ToListAsync(ct);
        return Results.Ok(rows.Select(r => new ConversationResponse(r.UserId, r.LastAt, r.Asked)));
    }
}
