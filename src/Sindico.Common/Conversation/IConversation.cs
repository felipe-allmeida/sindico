namespace Sindico.Common.Conversation;

/// <summary>
///     Answers a message a person sent from a phone.
/// </summary>
/// <remarks>
///     Declared here and implemented by the conversation module. It does not depend on the channel: the WhatsApp
///     webhook and the simulator of the administrator both call it.
/// </remarks>
/// <summary>
///     Represents a file that came with a message.
/// </summary>
/// <param name="Name">The name the person gave the file, or an empty text.</param>
public sealed record IncomingFile(string Name, byte[] Content);

public interface IConversation
{
    /// <summary>
    ///     Handles one message and returns the replies, in order.
    /// </summary>
    /// <param name="phone">The phone the message came from.</param>
    /// <param name="text">The text of the message, or the caption of its file.</param>
    /// <param name="files">The photos and documents that came with the message.</param>
    /// <param name="unreadable">Whether the message is of a kind the conversation does not read, such as audio.</param>
    /// <param name="keep">Whether the message and its answer join the history the team reads. A simulation does not.</param>
    Task<IReadOnlyList<ChatReply>> HandleAsync(
        string? phone, string? text, CancellationToken ct, IReadOnlyList<IncomingFile>? files = null, bool unreadable = false, bool keep = true);

    /// <summary>
    ///     Records that the introduction of the conversation reached the person of this phone. Until then every
    ///     answer starts with it again.
    /// </summary>
    Task IntroducedAsync(string? phone, CancellationToken ct);
}
