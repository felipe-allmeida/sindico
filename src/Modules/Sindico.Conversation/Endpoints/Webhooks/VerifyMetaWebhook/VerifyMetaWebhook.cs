using Sindico.Common.Endpoints;
using Sindico.Conversation.Infrastructure;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Options;

namespace Sindico.Conversation.Endpoints.Webhooks.VerifyMetaWebhook;

public sealed class VerifyMetaWebhook : IEndpoint
{
    // Anonymous on purpose: Meta calls it without a session and proves itself with the verify token.
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/webhooks/meta", Handle).AllowAnonymous().WithTags("Webhooks");

    /// <summary>
    ///     Answers the check Meta makes when the webhook address is saved in the app.
    /// </summary>
    /// <remarks>
    ///     Meta sends the verify token typed in its panel and a challenge. The challenge is returned as plain text
    ///     only when the token is the one configured here.
    /// </remarks>
    private static IResult Handle(
        [FromQuery(Name = "hub.mode")] string? mode, [FromQuery(Name = "hub.verify_token")] string? token,
        [FromQuery(Name = "hub.challenge")] string? challenge, IOptions<MetaOptions> options, HttpContext http)
    {
        var meta = options.Value;
        if (!meta.CanReceive) return ConversationErrors.WebhookUnavailable.ToProblem(http);
        if (mode != "subscribe" || !MetaSignature.SameSecret(meta.VerifyToken.Trim(), token))
            return ConversationErrors.InvalidVerifyToken.ToProblem(http);
        return Results.Text(challenge ?? "", "text/plain");
    }
}
