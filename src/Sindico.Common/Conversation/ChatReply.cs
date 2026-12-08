namespace Sindico.Common.Conversation;

/// <summary>
///     Represents a stored file a conversation sends to a person.
/// </summary>
/// <param name="StorageKey">The key of the file in the file store.</param>
/// <param name="Name">The name shown to the person.</param>
/// <param name="ContentType">The content type found when the file was stored.</param>
public sealed record ChatFile(string StorageKey, string Name, string ContentType);

/// <summary>
///     Represents one reply of a conversation: a text, or a file with the text as its caption.
/// </summary>
/// <param name="Introduction">Whether this reply tells the person who is answering. The channel confirms it was delivered.</param>
public sealed record ChatReply(string Text, ChatFile? File = null, bool Introduction = false)
{
    public static implicit operator ChatReply(string text) => new(text);
}
