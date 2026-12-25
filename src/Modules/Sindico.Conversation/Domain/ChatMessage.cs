using Sindico.Common.Tenancy;

namespace Sindico.Conversation.Domain;

/// <summary>
///     Defines how something a person asked the assistant ended.
/// </summary>
/// <remarks>
///     One ask can take several messages, such as a booking that needs the day and then the shift. Only the message
///     that ended it holds the result, so each ask is counted once.
/// </remarks>
public enum ChatOutcome
{
    /// <summary>The message ended nothing: a greeting, the options, or a step of an ask still going on.</summary>
    None = 0,

    /// <summary>The assistant answered the question from what the building registered.</summary>
    Answered = 1,

    /// <summary>The question found nothing registered.</summary>
    NoAnswer = 2,

    /// <summary>A request was opened for the team.</summary>
    RequestOpened = 3,
}

/// <summary>
///     Defines what a person asked the assistant about.
/// </summary>
public enum ChatTopic
{
    /// <summary>A question about the building, answered from what the building registered.</summary>
    BuildingQuestion = 1,

    /// <summary>The booking of a common area: whether a day is free, asking for it or cancelling it.</summary>
    Booking = 2,

    /// <summary>A document, the notices, the polls or the requests the person opened.</summary>
    DocumentsAndNotices = 3,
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
        Sindico.Common.Conversation.ChatFile? file = null, ChatTopic? topic = null, Guid? requestId = null)
    {
        // Only a message that ended an ask says what it was about, and only one that opened a request points to it.
        Topic = outcome == ChatOutcome.None ? null : topic;
        RequestId = outcome == ChatOutcome.RequestOpened ? requestId : null;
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
    ///     Gets how the ask ended, on the message of the person that ended it.
    /// </summary>
    public ChatOutcome Outcome { get; private set; }

    /// <summary>
    ///     Gets what the ask was about. A message kept before the topic was recorded has none.
    /// </summary>
    public ChatTopic? Topic { get; private set; }

    /// <summary>
    ///     Gets the request this message opened for the team.
    /// </summary>
    public Guid? RequestId { get; private set; }

    /// <summary>
    ///     Determines whether a result reached next in the same conversation ends the ask this message had ended.
    /// </summary>
    /// <remarks>
    ///     A request opened after a question, or after anything that found no answer, is the end of that ask: it
    ///     counts as a request, not as an answer. A booking or a poll that goes on, from the day to the booking or
    ///     from the options to the vote, is one ask. A question followed by another question is two.
    /// </remarks>
    public bool GivesWayTo(ChatOutcome next, ChatTopic? topic) => Outcome != ChatOutcome.None && next switch
    {
        ChatOutcome.None => false,
        ChatOutcome.RequestOpened => Outcome == ChatOutcome.NoAnswer || Topic == ChatTopic.BuildingQuestion,
        _ => Topic is ChatTopic.Booking or ChatTopic.DocumentsAndNotices && Topic == topic,
    };

    /// <summary>
    ///     Leaves the result to the message that ended the ask after this one.
    /// </summary>
    public void GiveWay() => (Outcome, Topic) = (ChatOutcome.None, null);
}

/// <summary>
///     Represents how the asks of a period ended: what the assistant answered alone, by topic, and what it did not.
/// </summary>
/// <param name="Other">The asks answered before the topic was recorded.</param>
public sealed record AskTally(int BuildingQuestions, int Bookings, int DocumentsAndNotices, int Other, int RequestsOpened, int NoAnswer)
{
    /// <summary>
    ///     Gets how many asks the assistant answered without the team.
    /// </summary>
    public int Answered => BuildingQuestions + Bookings + DocumentsAndNotices + Other;

    public int Total => Answered + RequestsOpened + NoAnswer;

    /// <summary>
    ///     Counts each ask once, by how it ended. A message that ended nothing is not an ask.
    /// </summary>
    public static AskTally Of(IEnumerable<(ChatOutcome Outcome, ChatTopic? Topic, int Count)> ended)
    {
        var rows = ended.ToList();
        int Answers(ChatTopic? topic) => rows.Where(r => r.Outcome == ChatOutcome.Answered && r.Topic == topic).Sum(r => r.Count);
        int Ended(ChatOutcome outcome) => rows.Where(r => r.Outcome == outcome).Sum(r => r.Count);
        return new AskTally(
            Answers(ChatTopic.BuildingQuestion), Answers(ChatTopic.Booking), Answers(ChatTopic.DocumentsAndNotices), Answers(null),
            Ended(ChatOutcome.RequestOpened), Ended(ChatOutcome.NoAnswer));
    }
}
