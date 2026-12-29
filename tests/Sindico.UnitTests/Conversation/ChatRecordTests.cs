using Sindico.Common.Conversation;
using Sindico.Conversation.Domain;
using Sindico.Conversation.Infrastructure;

namespace Sindico.UnitTests.Conversation;

public class ChatRecordTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 16, 15, 0, 0, TimeSpan.Zero);

    [Fact]
    public void A_conversation_without_a_number_cannot_be_written_to()
    {
        var session = new ChatSession("5551999990000", Now);

        Assert.False(session.CanBeWrittenTo(Now));
    }

    [Theory]
    [InlineData(0, true)]
    [InlineData(23 * 60 - 1, true)]
    [InlineData(23 * 60, false)]
    [InlineData(23 * 60 + 1, false)]
    public void A_conversation_can_be_written_to_for_23_hours_after_the_last_message(int minutesLater, bool open)
    {
        var session = new ChatSession("5551999990000", Now);
        session.Touch(Now, "5551999990000");

        Assert.Equal(open, session.CanBeWrittenTo(Now + TimeSpan.FromMinutes(minutesLater)));
    }

    [Theory]
    [InlineData("555199999000012", true)]
    [InlineData("5551999990000123", false)]
    [InlineData("", false)]
    public void Only_a_number_of_up_to_15_digits_is_kept_as_the_address(string address, bool kept)
    {
        var session = new ChatSession("5551999990000", Now);
        session.Touch(Now, address);

        Assert.Equal(kept ? address : null, session.Address);
    }

    [Fact]
    public void A_later_message_without_a_number_keeps_the_address()
    {
        var session = new ChatSession("5551999990000", Now);
        session.Touch(Now, "5551999990000");
        session.Touch(Now + TimeSpan.FromMinutes(1));

        Assert.Equal("5551999990000", session.Address);
    }

    [Theory]
    [InlineData(ChatSession.DraftMaxLength, ChatSession.DraftMaxLength)]
    [InlineData(ChatSession.DraftMaxLength + 1, ChatSession.DraftMaxLength)]
    [InlineData(5, 5)]
    public void A_draft_is_cut_at_its_limit(int length, int kept)
    {
        var clarified = new ChatSession("5551999990000", Now);
        var offered = new ChatSession("5551999990000", Now);
        var draft = new string('a', length - 1) + "b";

        clarified.Clarify(draft);
        offered.Offer(draft);

        Assert.Equal(draft[..kept], clarified.Draft);
        Assert.Equal(draft[..kept], offered.Draft);
    }

    [Theory]
    [InlineData(PendingUpdate.TextMaxLength, PendingUpdate.TextMaxLength)]
    [InlineData(PendingUpdate.TextMaxLength + 1, PendingUpdate.TextMaxLength)]
    [InlineData(5, 5)]
    public void A_pending_update_is_cut_at_its_limit(int length, int kept)
    {
        var text = new string('a', length - 1) + "b";

        var pending = new PendingUpdate("5551999990000", text, Now);

        Assert.Equal((text[..kept], "5551999990000", Now), (pending.Text, pending.PhoneKey, pending.CreatedAt));
        Assert.NotEqual(Guid.Empty, pending.Id);
    }

    [Fact]
    public void A_delivery_records_the_notice_the_phone_and_how_it_ended()
    {
        var notice = Guid.NewGuid();

        var delivery = new NoticeDelivery(notice, "5551999990000", Now);
        var started = delivery.Outcome;
        delivery.Finish(NoticeOutcome.Waiting);

        Assert.Equal((notice, "5551999990000", Now, NoticeOutcome.Sending, NoticeOutcome.Waiting),
            (delivery.NoticeId, delivery.PhoneKey, delivery.StartedAt, started, delivery.Outcome));
        Assert.NotEqual(Guid.Empty, delivery.Id);
    }

    [Fact]
    public void An_announcement_keeps_only_the_counts()
    {
        var notice = Guid.NewGuid();

        var announcement = new Announcement(notice, 3, 2, 1, 4, Now);

        Assert.Equal((notice, 3, 2, 1, 4, Now),
            (announcement.NoticeId, announcement.Sent, announcement.Waiting, announcement.Failed, announcement.NoPhone, announcement.FinishedAt));
        Assert.NotEqual(Guid.Empty, announcement.Id);
    }

    [Theory]
    [InlineData(1, 4, 5)]
    [InlineData(3, 0, 3)]
    [InlineData(0, 2, 2)]
    [InlineData(0, 0, 0)]
    public void Before_the_e_mail_everyone_whatsapp_did_not_reach_missed_the_notice(int failed, int noPhone, int missed)
    {
        var announcement = new Announcement(Guid.NewGuid(), 3, 2, failed, noPhone, Now);

        Assert.Equal(missed, announcement.Missed);
        Assert.Equal((0, 0), (announcement.EmailSent, announcement.EmailFailed));
    }

    [Fact]
    public void After_the_e_mail_only_who_got_it_by_no_way_missed_the_notice()
    {
        var announcement = new Announcement(Guid.NewGuid(), 3, 2, 1, 4, Now);

        announcement.Emailed(sent: 4, failed: 1, missed: 1);

        Assert.Equal((4, 1, 1), (announcement.EmailSent, announcement.EmailFailed, announcement.Missed));
        Assert.Equal((3, 2, 1, 4), (announcement.Sent, announcement.Waiting, announcement.Failed, announcement.NoPhone));
    }

    [Fact]
    public void An_inbound_message_keeps_only_its_identifier_and_when_it_arrived()
    {
        var message = new InboundMessage("wamid.1", Now);

        Assert.Equal(("wamid.1", Now), (message.MessageId, message.ReceivedAt));
    }

    [Fact]
    public void A_pending_notice_records_the_notice_and_the_phone()
    {
        var notice = Guid.NewGuid();

        var pending = new PendingNotice("5551999990000", notice, Now);

        Assert.Equal(("5551999990000", notice, Now), (pending.PhoneKey, pending.NoticeId, pending.CreatedAt));
        Assert.NotEqual(Guid.Empty, pending.Id);
    }

    [Fact]
    public void A_pending_poll_records_the_poll_and_the_phone()
    {
        var poll = Guid.NewGuid();

        var pending = new PendingPoll("5551999990000", poll, Now);

        Assert.Equal(("5551999990000", poll, Now), (pending.PhoneKey, pending.PollId, pending.CreatedAt));
        Assert.NotEqual(Guid.Empty, pending.Id);
    }

    [Theory]
    [InlineData(ConversationEngine.MessageLength - 12, 1)]
    [InlineData(ConversationEngine.MessageLength - 11, 2)]
    public void Texts_are_joined_only_while_the_channel_takes_them_as_one_message(int length, int messages)
    {
        IReadOnlyList<ChatReply> replies = [new string('a', length), "0123456789"];

        var answer = ConversationEngine.OneMessage(replies);

        Assert.Equal(messages, answer.Count);
        Assert.Equal(length + 10, answer.Sum(r => r.Text.Replace("\n\n", "").Length));
    }
}
