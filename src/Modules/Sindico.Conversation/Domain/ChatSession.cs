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

/// <summary>
///     Represents how the sending of one notice to the people of a condo went.
/// </summary>
/// <remarks>
///     It holds only counts. Who received what is not kept.
/// </remarks>
public sealed class Announcement : Sindico.Common.Tenancy.ITenantOwned
{
    private Announcement() { }

    public Announcement(Guid noticeId, int sent, int waiting, int failed, int noPhone, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        (NoticeId, Sent, Waiting, Failed, NoPhone, FinishedAt) = (noticeId, sent, waiting, failed, noPhone, now);
        Missed = failed + noPhone;
    }

    /// <summary>
    ///     Records how the e-mail of the notice went and how many people got the notice by no way at all.
    /// </summary>
    public void Emailed(int sent, int failed, int missed) => (EmailSent, EmailFailed, Missed) = (sent, failed, missed);

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid NoticeId { get; private set; }
    public int Sent { get; private set; }
    public int Waiting { get; private set; }
    public int Failed { get; private set; }
    public int NoPhone { get; private set; }

    /// <summary>
    ///     Gets how many people the notice was sent to by e-mail.
    /// </summary>
    public int EmailSent { get; private set; }

    /// <summary>
    ///     Gets how many people the e-mail could not be sent to.
    /// </summary>
    public int EmailFailed { get; private set; }

    /// <summary>
    ///     Gets how many people got the notice neither on WhatsApp nor by e-mail.
    /// </summary>
    public int Missed { get; private set; }

    public DateTimeOffset FinishedAt { get; private set; }
}

/// <summary>
///     Represents how the sending of a notice to one phone ended.
/// </summary>
public enum NoticeOutcome
{
    /// <summary>
    ///     The sending started and did not finish, because the server stopped. It is not tried again.
    /// </summary>
    Sending,

    /// <summary>
    ///     The notice reached the conversation of the person.
    /// </summary>
    Sent,

    /// <summary>
    ///     The notice waits for the person's next message, with the template sent when there is one.
    /// </summary>
    Waiting,

    /// <summary>
    ///     The channel refused both the notice and the template.
    /// </summary>
    Failed,
}

/// <summary>
///     Represents one phone a notice is being sent to, while the sending lasts.
/// </summary>
/// <remarks>
///     It is saved before anything leaves for that phone, so a sending taken again after a stop skips it and never
///     sends the notice twice. The rows of a notice are deleted when its <see cref="Announcement" /> is written, so
///     once the sending ends only the counts remain.
/// </remarks>
public sealed class NoticeDelivery : Sindico.Common.Tenancy.ITenantOwned
{
    private NoticeDelivery() { }

    public NoticeDelivery(Guid noticeId, string phoneKey, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        (NoticeId, PhoneKey, StartedAt) = (noticeId, phoneKey, now);
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid NoticeId { get; private set; }
    public string PhoneKey { get; private set; } = "";
    public NoticeOutcome Outcome { get; private set; }
    public DateTimeOffset StartedAt { get; private set; }

    public void Finish(NoticeOutcome outcome) => Outcome = outcome;
}

/// <summary>
///     Represents what the team did on a request that the person has not been told yet, told when they next write.
/// </summary>
/// <remarks>
///     It carries the text to send, and it is deleted as soon as it is delivered.
/// </remarks>
public sealed class PendingUpdate : Sindico.Common.Tenancy.ITenantOwned
{
    public const int TextMaxLength = 2000;

    private PendingUpdate() { }

    public PendingUpdate(string phoneKey, string text, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        (PhoneKey, Text, CreatedAt) = (phoneKey, text.Length <= TextMaxLength ? text : text[..TextMaxLength], now);
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public string PhoneKey { get; private set; } = "";
    public string Text { get; private set; } = "";
    public DateTimeOffset CreatedAt { get; private set; }
}

/// <summary>
///     Represents a notice a person has not received yet, delivered when they next write.
/// </summary>
/// <remarks>
///     The channel only accepts a free message to someone who wrote in the last day, so a notice for anyone else
///     waits here. It holds no text: the notice is read again when it is delivered, and a withdrawn one is dropped.
/// </remarks>
public sealed class PendingNotice : Sindico.Common.Tenancy.ITenantOwned
{
    private PendingNotice() { }

    public PendingNotice(string phoneKey, Guid noticeId, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        (PhoneKey, NoticeId, CreatedAt) = (phoneKey, noticeId, now);
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public string PhoneKey { get; private set; } = "";
    public Guid NoticeId { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
}

/// <summary>
///     Represents a poll a person has not been told of yet, told when they next write.
/// </summary>
/// <remarks>
///     It holds no text: the poll is read again when the person writes, and one that closed, that they can no longer
///     vote in or that they already answered is dropped.
/// </remarks>
public sealed class PendingPoll : Sindico.Common.Tenancy.ITenantOwned
{
    private PendingPoll() { }

    public PendingPoll(string phoneKey, Guid pollId, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        (PhoneKey, PollId, CreatedAt) = (phoneKey, pollId, now);
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public string PhoneKey { get; private set; } = "";
    public Guid PollId { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
}

/// <summary>
///     Represents a file a person sent before the request it belongs to was open.
/// </summary>
/// <remarks>
///     The bytes are already in the file store, under the identifier of the draft. When the request is opened the
///     file joins it under the same identifier and this row is removed.
/// </remarks>
public sealed class DraftFile : Sindico.Common.Tenancy.ITenantOwned
{
    /// <summary>
    ///     How long an expired draft is kept before it is deleted, past any conversation still finishing with it.
    /// </summary>
    public static readonly TimeSpan Grace = TimeSpan.FromDays(1);

    private DraftFile() { }

    /// <summary>
    ///     Returns the moment before which a draft is abandoned: it waited longer than <see cref="ChatSession.IdleLimit" />
    ///     and the <see cref="Grace" /> after it.
    /// </summary>
    public static DateTimeOffset AbandonedBefore(DateTimeOffset now) => now - ChatSession.IdleLimit - Grace;

    /// <summary>
    ///     Determines whether a draft still waits for its request.
    /// </summary>
    public bool IsWaiting(DateTimeOffset now) => At >= now - ChatSession.IdleLimit;

    public DraftFile(Guid id, string phoneKey, string fileName, string contentType, long size, DateTimeOffset now)
    {
        (Id, PhoneKey, FileName, ContentType, Size, At) = (id, phoneKey, fileName, contentType, size, now);
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public string PhoneKey { get; private set; } = "";
    public string FileName { get; private set; } = "";
    public string ContentType { get; private set; } = "";
    public long Size { get; private set; }
    public DateTimeOffset At { get; private set; }
}
