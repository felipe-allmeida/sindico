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
    /// <summary>
    ///     The conversation asked for a missing detail of a request written in free text.
    /// </summary>
    Clarifying = 4,
    /// <summary>
    ///     The conversation offered to open a request for the team to answer a question.
    /// </summary>
    Offering = 5,
    /// <summary>
    ///     The conversation listed the open polls and waits for the number of one.
    /// </summary>
    ChoosingPoll = 6,
    /// <summary>
    ///     The conversation showed the options of the poll in <see cref="ChatSession.PollId" /> and waits for one.
    /// </summary>
    Voting = 7,
}

/// <summary>
///     Represents where the conversation with one phone stands.
/// </summary>
/// <remarks>
///     It belongs to no condo, because it exists before the person chooses one. It holds the step, the condo
///     chosen, the category of the request being written and the poll being voted. The only message text it holds is the draft of a
///     request the person has not finished describing, which is erased when the request is opened, when the
///     person goes back to the options and after the idle limit.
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
    ///     Gets the number exactly as the channel reported it in the last message, which is the form the channel
    ///     accepts to answer. It can differ from the registered phone, for instance by the ninth digit.
    /// </summary>
    public string? Address { get; private set; }

    /// <summary>
    ///     The time after a message during which the channel accepts a free message to the person. WhatsApp gives
    ///     a day; an hour is kept as margin.
    /// </summary>
    public static readonly TimeSpan ReplyWindow = TimeSpan.FromHours(23);

    public bool CanBeWrittenTo(DateTimeOffset now) => Address is not null && now - UpdatedAt < ReplyWindow;

    /// <summary>
    ///     Records a new message, going back to the options when the conversation was idle for too long.
    /// </summary>
    /// <param name="address">The number as the channel reported it, as digits.</param>
    public void Touch(DateTimeOffset now, string? address = null)
    {
        if (address is { Length: > 0 and <= 15 }) Address = address;
        if (now - UpdatedAt > IdleLimit)
        {
            ToMenu();
            LastRequestId = null;
            IntroducedAt = null;
            ResultMessageId = null;
        }

        UpdatedAt = now;
    }

    public const int DraftMaxLength = 2000;

    /// <summary>
    ///     Gets what the person wrote so far about a request that is not open yet.
    /// </summary>
    public string? Draft { get; private set; }

    /// <summary>
    ///     Gets the request opened a moment ago in this conversation, which a file or a complement sent next joins.
    /// </summary>
    public Guid? LastRequestId { get; private set; }

    /// <summary>
    ///     Gets the poll whose options were just shown, while the conversation waits for the vote.
    /// </summary>
    public Guid? PollId { get; private set; }

    public void ToMenu() => (Step, Category, Draft, PollId) = (ChatStep.Menu, null, null, null);

    public void AskPoll() => (Step, Category, Draft, PollId) = (ChatStep.ChoosingPoll, null, null, null);

    public void AskVote(Guid pollId) => (Step, Category, Draft, PollId) = (ChatStep.Voting, null, null, pollId);

    /// <summary>
    ///     Keeps what the person wrote and waits for the missing detail.
    /// </summary>
    public void Clarify(string draft) => (Step, Category, Draft, PollId) = (ChatStep.Clarifying, null, Cut(draft), null);

    /// <summary>
    ///     Keeps the question of the person and waits for them to accept a request about it.
    /// </summary>
    public void Offer(string draft) => (Step, Category, Draft, PollId) = (ChatStep.Offering, null, Cut(draft), null);

    public void Remember(Guid requestId) => LastRequestId = requestId;

    /// <summary>
    ///     Gets the message that holds the result of what the person asked, while they can still go on with the same
    ///     ask. A result reached next can take its place, so the ask is counted once.
    /// </summary>
    /// <remarks>
    ///     It is cleared when the conversation is back at the options and after the idle limit.
    /// </remarks>
    public Guid? ResultMessageId { get; private set; }

    public void KeepResult(Guid? messageId) => ResultMessageId = messageId;

    /// <summary>
    ///     Gets when the person was told, in this conversation, that an artificial intelligence answers. It is
    ///     cleared after the idle limit, so the next conversation says it again.
    /// </summary>
    public DateTimeOffset? IntroducedAt { get; private set; }

    public void Introduce(DateTimeOffset now) => IntroducedAt = now;

    private static string Cut(string text) => text.Length <= DraftMaxLength ? text : text[..DraftMaxLength];

    public void AskCondo() => (Step, Category, CondoId, PollId) = (ChatStep.ChoosingCondo, null, null, null);

    public void ChooseCondo(Guid condoId) => (Step, Category, CondoId, PollId) = (ChatStep.Menu, null, condoId, null);

    public void AskCategory() => (Step, Category, PollId) = (ChatStep.ChoosingCategory, null, null);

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
