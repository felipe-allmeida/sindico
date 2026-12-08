namespace Sindico.Conversation.Domain;

/// <summary>
///     Specifies what the conversation is waiting for.
/// </summary>
public enum ChatStep
{
    /// <summary>
    ///     Any message shows the options.
    /// </summary>
    Menu = 0,
    ChoosingCondo = 1,
    ChoosingCategory = 2,
    WritingRequest = 3,
}

/// <summary>
///     Represents where the conversation with one phone stands.
/// </summary>
/// <remarks>
///     It belongs to no condo, because it exists before the person chooses one. It holds no message text: only the
///     step, the condo chosen and the category of the request being written.
/// </remarks>
public sealed class ChatSession
{
    /// <summary>
    ///     The time without messages after which a conversation starts again from the options.
    /// </summary>
    public static readonly TimeSpan IdleLimit = TimeSpan.FromMinutes(30);

    private ChatSession() { }

    public ChatSession(string phoneKey, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        PhoneKey = phoneKey;
        UpdatedAt = now;
    }

    public Guid Id { get; private set; }
    public string PhoneKey { get; private set; } = "";
    public Guid? CondoId { get; private set; }
    public ChatStep Step { get; private set; }
    public string? Category { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    /// <summary>
    ///     Records a new message, going back to the options when the conversation was idle for too long.
    /// </summary>
    public void Touch(DateTimeOffset now)
    {
        if (now - UpdatedAt > IdleLimit) ToMenu();
        UpdatedAt = now;
    }

    public void ToMenu() => (Step, Category) = (ChatStep.Menu, null);

    public void AskCondo() => (Step, Category, CondoId) = (ChatStep.ChoosingCondo, null, null);

    public void ChooseCondo(Guid condoId) => (Step, Category, CondoId) = (ChatStep.Menu, null, condoId);

    public void AskCategory() => (Step, Category) = (ChatStep.ChoosingCategory, null);

    public void ChooseCategory(string category) => (Step, Category) = (ChatStep.WritingRequest, category);
}

/// <summary>
///     Represents a message already received from the channel, kept so that a repeated delivery is answered once.
/// </summary>
/// <remarks>
///     It belongs to no condo and holds only the identifier the channel gave the message.
/// </remarks>
public sealed class InboundMessage
{
    public const int IdMaxLength = 200;

    private InboundMessage() { }

    public InboundMessage(string messageId, DateTimeOffset now)
    {
        MessageId = messageId;
        ReceivedAt = now;
    }

    public string MessageId { get; private set; } = "";
    public DateTimeOffset ReceivedAt { get; private set; }
}
