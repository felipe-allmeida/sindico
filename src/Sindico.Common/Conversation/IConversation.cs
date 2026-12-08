namespace Sindico.Common.Conversation;

/// <summary>
///     Answers a message a person sent from a phone.
/// </summary>
/// <remarks>
///     Declared here and implemented by the conversation module. It does not depend on the channel: the WhatsApp
///     webhook and the simulator of the administrator both call it.
/// </remarks>
public interface IConversation
{
    /// <summary>
    ///     Handles one message and returns the replies, in order.
    /// </summary>
    /// <param name="phone">The phone the message came from.</param>
    /// <param name="text">The text of the message.</param>
    Task<IReadOnlyList<ChatReply>> HandleAsync(string? phone, string? text, CancellationToken ct);
}
