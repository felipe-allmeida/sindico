using Sindico.Common.Conversation;
using Sindico.Common.Endpoints;
using Sindico.Identity.Infrastructure;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Identity.Endpoints.Admin;

public sealed record SimulateChatRequest(string? Phone, string? Text);
public sealed record SimulateChatResponse(IReadOnlyList<string> Replies);

public sealed class SimulateChat : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/admin/chat", Handle).RequireAdmin().WithTags("Admin");

    /// <summary>
    ///     Answers a message as if it had arrived from a phone on WhatsApp, without sending anything to Meta.
    /// </summary>
    /// <remarks>
    ///     Only the administrator may call it, because it speaks as any registered phone of any condo. What it does
    ///     is real: a request opened here is opened in the condo.
    /// </remarks>
    private static async Task<IResult> Handle(SimulateChatRequest request, IConversation conversation, CancellationToken ct)
    {
        var replies = await conversation.HandleAsync(request.Phone, request.Text, ct, keep: false);
        if (replies.Any(r => r.Introduction)) await conversation.IntroducedAsync(request.Phone, ct);
        // A file is shown by its name: the simulator sends nothing.
        return Results.Ok(new SimulateChatResponse([.. replies.Select(r => r.File is null ? r.Text : $"[{r.File.Name}] {r.Text}".TrimEnd())]));
    }
}
