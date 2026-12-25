using Sindico.Conversation.Domain;

namespace Sindico.UnitTests.Conversation;

public class AskResultTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 25, 15, 0, 0, TimeSpan.Zero);

    private static ChatMessage Ended(ChatOutcome outcome, ChatTopic? topic = null, Guid? requestId = null) =>
        new(Guid.CreateVersion7(), fromPerson: true, "?", 0, Now, outcome, topic: topic, requestId: requestId);

    [Fact]
    public void A_message_that_ended_an_ask_keeps_the_result_the_topic_and_the_request_it_opened()
    {
        var request = Guid.NewGuid();

        var answered = Ended(ChatOutcome.Answered, ChatTopic.Booking, request);
        var opened = Ended(ChatOutcome.RequestOpened, requestId: request);

        Assert.Equal((ChatOutcome.Answered, ChatTopic.Booking, null), (answered.Outcome, answered.Topic, answered.RequestId));
        Assert.Equal((ChatOutcome.RequestOpened, null, request), (opened.Outcome, opened.Topic, opened.RequestId));
    }

    [Fact]
    public void A_message_that_ended_nothing_has_no_topic_and_no_request()
    {
        var step = Ended(ChatOutcome.None, ChatTopic.Booking, Guid.NewGuid());

        Assert.Equal((ChatOutcome.None, null, null), (step.Outcome, step.Topic, step.RequestId));
    }

    [Theory]
    // A request opened after a question, answered or not, is the end of that ask.
    [InlineData(ChatOutcome.Answered, ChatTopic.BuildingQuestion, ChatOutcome.RequestOpened, null, true)]
    [InlineData(ChatOutcome.NoAnswer, ChatTopic.BuildingQuestion, ChatOutcome.RequestOpened, null, true)]
    [InlineData(ChatOutcome.NoAnswer, ChatTopic.Booking, ChatOutcome.RequestOpened, null, true)]
    [InlineData(ChatOutcome.NoAnswer, ChatTopic.DocumentsAndNotices, ChatOutcome.RequestOpened, null, true)]
    [InlineData(ChatOutcome.NoAnswer, null, ChatOutcome.RequestOpened, null, true)]
    // A request about something else leaves an answered booking or poll counted.
    [InlineData(ChatOutcome.Answered, ChatTopic.Booking, ChatOutcome.RequestOpened, null, false)]
    [InlineData(ChatOutcome.Answered, ChatTopic.DocumentsAndNotices, ChatOutcome.RequestOpened, null, false)]
    [InlineData(ChatOutcome.Answered, null, ChatOutcome.RequestOpened, null, false)]
    // A booking or a poll that goes on is one ask.
    [InlineData(ChatOutcome.Answered, ChatTopic.Booking, ChatOutcome.Answered, ChatTopic.Booking, true)]
    [InlineData(ChatOutcome.Answered, ChatTopic.DocumentsAndNotices, ChatOutcome.Answered, ChatTopic.DocumentsAndNotices, true)]
    [InlineData(ChatOutcome.NoAnswer, ChatTopic.Booking, ChatOutcome.Answered, ChatTopic.Booking, true)]
    [InlineData(ChatOutcome.Answered, ChatTopic.Booking, ChatOutcome.NoAnswer, ChatTopic.Booking, true)]
    // A question followed by another question is two asks, and so is a change of topic.
    [InlineData(ChatOutcome.Answered, ChatTopic.BuildingQuestion, ChatOutcome.Answered, ChatTopic.BuildingQuestion, false)]
    [InlineData(ChatOutcome.NoAnswer, ChatTopic.BuildingQuestion, ChatOutcome.Answered, ChatTopic.BuildingQuestion, false)]
    [InlineData(ChatOutcome.Answered, ChatTopic.BuildingQuestion, ChatOutcome.Answered, ChatTopic.Booking, false)]
    [InlineData(ChatOutcome.Answered, ChatTopic.Booking, ChatOutcome.Answered, ChatTopic.DocumentsAndNotices, false)]
    [InlineData(ChatOutcome.Answered, ChatTopic.DocumentsAndNotices, ChatOutcome.Answered, ChatTopic.Booking, false)]
    [InlineData(ChatOutcome.Answered, ChatTopic.Booking, ChatOutcome.Answered, null, false)]
    [InlineData(ChatOutcome.Answered, null, ChatOutcome.Answered, null, false)]
    // A step that ended nothing takes the place of no result, and a message without a result has none to give.
    [InlineData(ChatOutcome.Answered, ChatTopic.Booking, ChatOutcome.None, ChatTopic.Booking, false)]
    [InlineData(ChatOutcome.NoAnswer, ChatTopic.BuildingQuestion, ChatOutcome.None, null, false)]
    [InlineData(ChatOutcome.None, null, ChatOutcome.RequestOpened, null, false)]
    [InlineData(ChatOutcome.None, null, ChatOutcome.Answered, ChatTopic.Booking, false)]
    public void A_result_gives_way_only_to_the_end_of_the_same_ask(ChatOutcome outcome, ChatTopic? topic, ChatOutcome next, ChatTopic? nextTopic, bool givesWay)
    {
        Assert.Equal(givesWay, Ended(outcome, topic).GivesWayTo(next, nextTopic));
    }

    [Fact]
    public void A_message_that_gave_way_holds_no_result()
    {
        var earlier = Ended(ChatOutcome.Answered, ChatTopic.BuildingQuestion);

        earlier.GiveWay();

        Assert.Equal((ChatOutcome.None, null), (earlier.Outcome, earlier.Topic));
        Assert.False(earlier.GivesWayTo(ChatOutcome.RequestOpened, null));
    }

    [Fact]
    public void The_result_kept_by_a_conversation_is_forgotten_after_the_idle_limit_and_not_before()
    {
        var (fresh, idle) = (new ChatSession("5551999990000", Now), new ChatSession("5551999990000", Now));
        var message = Guid.NewGuid();
        fresh.KeepResult(message);
        idle.KeepResult(message);

        fresh.Touch(Now + ChatSession.IdleLimit);
        idle.Touch(Now + ChatSession.IdleLimit + TimeSpan.FromTicks(1));

        Assert.Equal((message, null), (fresh.ResultMessageId, idle.ResultMessageId));
    }

    [Fact]
    public void Each_ask_is_counted_once_by_how_it_ended_and_an_answer_without_topic_is_other()
    {
        var tally = AskTally.Of([
            (ChatOutcome.Answered, ChatTopic.BuildingQuestion, 7),
            (ChatOutcome.Answered, ChatTopic.Booking, 5),
            (ChatOutcome.Answered, ChatTopic.DocumentsAndNotices, 4),
            (ChatOutcome.Answered, null, 2),
            (ChatOutcome.RequestOpened, null, 3),
            (ChatOutcome.NoAnswer, ChatTopic.BuildingQuestion, 1),
            (ChatOutcome.NoAnswer, ChatTopic.Booking, 10),
            (ChatOutcome.None, null, 100),
        ]);

        Assert.Equal(new AskTally(7, 5, 4, 2, 3, 11), tally);
        Assert.Equal((18, 32), (tally.Answered, tally.Total));
    }

    [Fact]
    public void A_period_without_asks_counts_nothing()
    {
        var tally = AskTally.Of([]);

        Assert.Equal(new AskTally(0, 0, 0, 0, 0, 0), tally);
        Assert.Equal((0, 0), (tally.Answered, tally.Total));
    }
}
