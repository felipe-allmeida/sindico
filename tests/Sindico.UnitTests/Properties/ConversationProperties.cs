using Sindico.Conversation.Domain;
using FsCheck.Xunit;

namespace Sindico.UnitTests.Properties;

public class ConversationProperties
{
    private static readonly DateTimeOffset Now = new(2026, 12, 25, 15, 0, 0, TimeSpan.Zero);
    private static readonly ChatOutcome[] Outcomes = Enum.GetValues<ChatOutcome>();
    private static readonly ChatTopic?[] Topics = [null, .. Enum.GetValues<ChatTopic>().Cast<ChatTopic?>()];

    private static ChatOutcome Outcome(byte pick) => Outcomes[pick % Outcomes.Length];

    private static ChatTopic? Topic(byte pick) => Topics[pick % Topics.Length];

    /// <summary>
    ///     Verifies that every message that ended an ask is counted in exactly one place, and that a message that
    ///     ended nothing is never counted.
    /// </summary>
    [Property]
    public bool Every_ask_that_ended_is_counted_exactly_once(byte[] outcomes, byte[] topics)
    {
        var ended = outcomes.Select((o, i) => (Outcome: Outcome(o), Topic: Topic(topics.Length == 0 ? (byte)0 : topics[i % topics.Length]), Count: 1)).ToList();

        var tally = AskTally.Of(ended);

        var asks = ended.Count(e => e.Outcome != ChatOutcome.None);
        return tally.Total == asks
               && tally.Answered == ended.Count(e => e.Outcome == ChatOutcome.Answered)
               && tally.BuildingQuestions + tally.Bookings + tally.DocumentsAndNotices + tally.Other + tally.RequestsOpened + tally.NoAnswer == asks
               && tally.Answered <= tally.Total;
    }

    /// <summary>
    ///     Verifies that the order the counts arrive in does not change the tally.
    /// </summary>
    [Property]
    public bool The_tally_does_not_depend_on_the_order(byte[] outcomes, byte topic)
    {
        var ended = outcomes.Select(o => (Outcome(o), Topic((byte)(o + topic)), 1)).ToList();

        return AskTally.Of(ended) == AskTally.Of(Enumerable.Reverse(ended));
    }

    /// <summary>
    ///     Verifies that, whatever follows, a conversation of two results in a row ends with one or two asks, never
    ///     none: the earlier result gives way only when the next message holds a result of its own.
    /// </summary>
    [Property]
    public bool A_result_gives_way_only_to_another_result_and_then_holds_none(byte outcome, byte topic, byte next, byte nextTopic)
    {
        var earlier = new ChatMessage(Guid.CreateVersion7(), fromPerson: true, "?", 0, Now, Outcome(outcome), topic: Topic(topic));
        var gives = earlier.GivesWayTo(Outcome(next), Topic(nextTopic));
        if (!gives) return true;

        earlier.GiveWay();
        return Outcome(outcome) != ChatOutcome.None && Outcome(next) != ChatOutcome.None
               && earlier is { Outcome: ChatOutcome.None, Topic: null };
    }

    /// <summary>
    ///     Verifies that two questions about the building in a row are always two asks, whether or not each found an answer.
    /// </summary>
    [Property]
    public bool A_question_never_gives_way_to_another_question(bool firstAnswered, bool secondAnswered)
    {
        var first = new ChatMessage(Guid.CreateVersion7(), fromPerson: true, "?", 0, Now,
            firstAnswered ? ChatOutcome.Answered : ChatOutcome.NoAnswer, topic: ChatTopic.BuildingQuestion);

        return !first.GivesWayTo(secondAnswered ? ChatOutcome.Answered : ChatOutcome.NoAnswer, ChatTopic.BuildingQuestion);
    }
}
