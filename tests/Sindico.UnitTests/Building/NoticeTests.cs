using Sindico.Building;
using Sindico.Building.Domain;

namespace Sindico.UnitTests.Building;

public class NoticeTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 7, 13, 0, 0, 500, TimeSpan.Zero);
    private static readonly DateTimeOffset NowSecond = new(2026, 12, 7, 13, 0, 0, TimeSpan.Zero);
    private static readonly Guid Staff = Guid.CreateVersion7();

    private static Notice Scheduled(DateTimeOffset at) => Notice.Publish("Portão", "Conserto na sexta.", Staff, Now, at).Value!;

    [Fact]
    public void A_notice_without_a_time_goes_out_as_it_is_written()
    {
        var notice = Notice.Publish(" Portão ", " Conserto na sexta. ", Staff, Now).Value!;

        Assert.Equal(("Portão", "Conserto na sexta.", Staff), (notice.Title, notice.Body, notice.PublishedByUserId));
        Assert.Equal((Now, Now, null), (notice.PublishedAt, notice.SentAt, notice.ScheduledFor));
        Assert.True(notice.StartSending(null, Now.AddSeconds(5)));
        Assert.Equal(Now, notice.SentAt);
    }

    [Fact]
    public void A_notice_with_a_time_waits_for_it_kept_in_whole_seconds()
    {
        var at = Now.AddDays(3);

        var notice = Scheduled(at);

        Assert.Equal((null, NowSecond.AddDays(3), Now), (notice.SentAt, notice.ScheduledFor, notice.PublishedAt));
    }

    [Fact]
    public void A_time_that_passed_or_is_more_than_a_year_ahead_is_refused()
    {
        Assert.Equal(BuildingErrors.SendTimePast, Notice.Publish("Portão", "Texto.", Staff, Now, Now).Error);
        Assert.Equal(BuildingErrors.SendTimePast, Notice.Publish("Portão", "Texto.", Staff, Now, Now.AddMinutes(-1)).Error);
        Assert.Equal(BuildingErrors.SendTimeTooFar, Notice.Publish("Portão", "Texto.", Staff, Now, Now.AddYears(1).AddSeconds(1)).Error);
        Assert.True(Notice.Publish("Portão", "Texto.", Staff, Now, Now.AddYears(1)).IsSuccess);
        Assert.True(Notice.Publish("Portão", "Texto.", Staff, Now, Now.AddSeconds(1)).IsSuccess);
    }

    [Fact]
    public void The_job_of_the_time_sends_the_notice_once_it_is_marked_as_going_out()
    {
        var notice = Scheduled(Now.AddHours(2));
        var late = Now.AddHours(5);

        Assert.False(notice.StartSending(null, late));
        Assert.False(notice.StartSending(NowSecond.AddHours(1), late));
        Assert.Null(notice.SentAt);
        Assert.True(notice.StartSending(NowSecond.AddHours(2), late));
        Assert.Equal((late, late), (notice.SentAt, notice.PublishedAt));
        // The same job taken again after a stop goes on, and the time of the sending stays.
        Assert.True(notice.StartSending(NowSecond.AddHours(2), late.AddMinutes(1)));
        Assert.Equal(late, notice.SentAt);
    }

    [Fact]
    public void A_waiting_notice_is_edited_and_the_job_of_the_old_time_no_longer_sends_it()
    {
        var notice = Scheduled(Now.AddHours(2));

        var error = notice.Edit(" Portão novo ", " Sábado. ", Now.AddHours(4), Now.AddMinutes(1));

        Assert.Null(error);
        Assert.Equal(("Portão novo", "Sábado.", NowSecond.AddHours(4)), (notice.Title, notice.Body, notice.ScheduledFor));
        Assert.Null(notice.SentAt);
        Assert.False(notice.StartSending(NowSecond.AddHours(2), Now.AddHours(2)));
        Assert.True(notice.StartSending(NowSecond.AddHours(4), Now.AddHours(4)));
    }

    [Fact]
    public void An_edit_that_is_refused_changes_nothing_of_the_time()
    {
        var notice = Scheduled(Now.AddHours(2));

        Assert.Equal(BuildingErrors.TitleRequired, notice.Edit(" ", "Texto.", Now.AddHours(4), Now));
        Assert.Equal(BuildingErrors.BodyRequired, notice.Edit("Portão", " ", Now.AddHours(4), Now));
        Assert.Equal(BuildingErrors.SendTimePast, notice.Edit("Portão", "Texto.", Now.AddHours(-1), Now));
        Assert.Equal(BuildingErrors.SendTimeTooFar, notice.Edit("Portão", "Texto.", Now.AddYears(2), Now));
        Assert.Equal((NowSecond.AddHours(2), null), (notice.ScheduledFor, notice.SentAt));
    }

    [Fact]
    public void A_waiting_notice_sent_now_goes_out_and_only_its_new_job_sends_it()
    {
        var notice = Scheduled(Now.AddHours(2));
        var pressed = Now.AddMinutes(10);

        Assert.Null(notice.SendNow(pressed));

        Assert.Equal((pressed, pressed, NowSecond.AddMinutes(10)), (notice.SentAt, notice.PublishedAt, notice.ScheduledFor));
        Assert.False(notice.StartSending(NowSecond.AddHours(2), Now.AddHours(2)));
        Assert.True(notice.StartSending(NowSecond.AddMinutes(10), pressed.AddSeconds(1)));
        Assert.Equal(pressed, notice.SentAt);
    }

    [Fact]
    public void An_edit_without_a_time_makes_the_notice_go_out_now()
    {
        var notice = Scheduled(Now.AddHours(2));

        Assert.Null(notice.Edit("Portão", "Agora.", null, Now.AddMinutes(10)));

        Assert.Equal((Now.AddMinutes(10), NowSecond.AddMinutes(10), "Agora."), (notice.SentAt, notice.ScheduledFor, notice.Body));
    }

    [Fact]
    public void A_cancelled_notice_is_never_sent_and_is_not_changed_again()
    {
        var notice = Scheduled(Now.AddHours(2));

        Assert.Null(notice.Cancel(Now.AddMinutes(1)));

        Assert.Equal(Now.AddMinutes(1), notice.WithdrawnAt);
        Assert.False(notice.StartSending(NowSecond.AddHours(2), Now.AddHours(2)));
        Assert.Null(notice.SentAt);
        Assert.Equal(BuildingErrors.NoticeWithdrawn, notice.Cancel(Now));
        Assert.Equal(BuildingErrors.NoticeWithdrawn, notice.SendNow(Now));
        Assert.Equal(BuildingErrors.NoticeWithdrawn, notice.Edit("Portão", "Texto.", null, Now));
    }

    [Fact]
    public void A_notice_that_went_out_is_not_edited_sent_again_or_cancelled()
    {
        var sent = Notice.Publish("Portão", "Texto.", Staff, Now).Value!;
        var taken = Scheduled(Now.AddHours(2));
        taken.StartSending(NowSecond.AddHours(2), Now.AddHours(2));

        foreach (var notice in new[] { sent, taken })
        {
            Assert.Equal(BuildingErrors.NoticeAlreadySent, notice.Edit("Outro", "Outro.", null, Now.AddHours(3)));
            Assert.Equal(BuildingErrors.NoticeAlreadySent, notice.SendNow(Now.AddHours(3)));
            Assert.Equal(BuildingErrors.NoticeAlreadySent, notice.Cancel(Now.AddHours(3)));
            Assert.Equal(("Portão", null), (notice.Title, notice.WithdrawnAt));
            Assert.Null(notice.Withdraw(Now.AddHours(3)));
        }
    }

    [Fact]
    public void A_withdrawn_notice_is_not_sent_by_a_job_that_comes_late()
    {
        var notice = Notice.Publish("Portão", "Texto.", Staff, Now).Value!;
        notice.Withdraw(Now.AddSeconds(1));

        Assert.False(notice.StartSending(null, Now.AddSeconds(2)));
    }

    [Theory]
    [InlineData("2026-12-28", "08:00", "2026-12-28T11:00:00Z")]
    [InlineData("2027-01-01", "00:00", "2027-01-01T03:00:00Z")]
    [InlineData("2026-12-28", "23:59", "2026-12-29T02:59:00Z")]
    public void The_day_and_the_time_are_read_in_the_time_of_the_condo(string day, string time, string instant)
    {
        Assert.Equal(DateTimeOffset.Parse(instant, System.Globalization.CultureInfo.InvariantCulture), NoticeSchedule.Parse(day, time));
    }

    [Theory]
    [InlineData(null, null)]
    [InlineData("2026-12-28", null)]
    [InlineData(null, "08:00")]
    [InlineData("28/12/2026", "08:00")]
    [InlineData("2026-12-28", "8h")]
    [InlineData("2026-12-28", "24:00")]
    [InlineData("2026-02-30", "08:00")]
    [InlineData("amanhã", "cedo")]
    public void What_is_not_a_day_and_a_time_is_not_read(string? day, string? time)
    {
        Assert.Null(NoticeSchedule.Parse(day, time));
    }

    [Fact]
    public void A_file_takes_the_place_left_by_one_taken_out()
    {
        var file = NoticeAttachment.Create(Guid.CreateVersion7(), 2, "foto.png", [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], 10).Value!;

        file.MoveTo(0);

        Assert.Equal(0, file.Position);
    }
}
