using Sindico.Common.Results;

namespace Sindico.Conversation;

public static class ConversationErrors
{
    public static readonly Error WebhookUnavailable = new("chat.webhook_unavailable", "The WhatsApp webhook is not configured.", ErrorKind.NotFound);
    public static readonly Error InvalidVerifyToken = new("chat.invalid_verify_token", "The verify token does not match.", ErrorKind.Forbidden);
    public static readonly Error UnknownOutcome = new("chat.unknown_outcome", "Unknown result. Use NoAnswer or RequestOpened.");
    public static readonly Error InvalidSignature = new("chat.invalid_signature", "The signature of the message is not valid.", ErrorKind.Unauthorized);
}
