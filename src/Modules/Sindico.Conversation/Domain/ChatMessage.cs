using Sindico.Common.Tenancy;

namespace Sindico.Conversation.Domain;

/// <summary>
///     Defines what became of a message a person wrote.
/// </summary>
public enum ChatOutcome
{
    None = 0,

    /// <summary>The assistant answered the question from what the building registered.</summary>
    Answered = 1,

    /// <summary>The question found nothing registered.</summary>
    NoAnswer = 2,

    /// <summary>A request was opened for the team.</summary>
    RequestOpened = 3,
}

/// <summary>
///     Represents one message of the conversation between a person of the condo and the assistant, kept so the
///     management team can read what was asked and what was answered.
/// </summary>
/// <remarks>
///     It is kept only for a person already recognized inside a condo, and it is the record of the service: it is
///     not deleted with time. The phone number is never stored here: the person is known by the user.
/// </remarks>
public sealed class ChatMessage : ITenantOwned
{
    public const int TextMaxLength = 4000;

    private ChatMessage() { }

    public ChatMessage(
        Guid userId, bool fromPerson, string text, int files, DateTimeOffset at, ChatOutcome outcome = ChatOutcome.None,
        Sindico.Common.Conversation.ChatFile? file = null)
    {
        (FileKey, FileName, FileType) = (file?.StorageKey, file?.Name, file?.ContentType);
        Id = Guid.CreateVersion7();
        UserId = userId;
        FromPerson = fromPerson;
        Text = text.Length <= TextMaxLength ? text : text[..TextMaxLength];
        Files = files;
        At = at;
        Outcome = outcome;
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }

    /// <summary>
    ///     Gets the person of the conversation, whoever wrote this message.
    /// </summary>
    public Guid UserId { get; private set; }

    /// <summary>
    ///     Gets a value indicating whether the person wrote it. Otherwise the assistant did.
    /// </summary>
    public bool FromPerson { get; private set; }

    public string Text { get; private set; } = "";

    /// <summary>
    ///     Gets how many files came with the message.
    /// </summary>
    public int Files { get; private set; }

    /// <summary>
    ///     Gets where the file the assistant sent with the message is stored, so the team sees what the person saw.
    /// </summary>
    public string? FileKey { get; private set; }

    public string? FileName { get; private set; }
    public string? FileType { get; private set; }

    public DateTimeOffset At { get; private set; }

    /// <summary>
    ///     Gets what became of the message, for one the person wrote.
    /// </summary>
    public ChatOutcome Outcome { get; private set; }
}
