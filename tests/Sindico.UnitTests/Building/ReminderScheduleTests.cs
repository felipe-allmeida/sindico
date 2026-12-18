using Sindico.Building.Domain;

namespace Sindico.UnitTests.Building;

public class ReminderScheduleTests
{
    private static readonly TimeSpan Brasilia = TimeSpan.FromHours(-3);
    private static readonly DateTimeOffset Now = new DateTimeOffset(2026, 12, 17, 15, 0, 0, Brasilia).ToUniversalTime();

    private static DateTimeOffset At8(int year, int month, int day) => new(year, month, day, 8, 0, 0, Brasilia);

    [Fact]
    public void A_far_due_date_is_reminded_ahead_and_on_the_day_at_8()
    {
        var schedule = ReminderSchedule.For(new DateOnly(2027, 3, 1), 30, Now);

        Assert.Equal([(ReminderStage.Ahead, At8(2027, 1, 30)), (ReminderStage.Due, At8(2027, 3, 1))], schedule);
    }

    [Fact]
    public void A_notice_day_already_past_is_reminded_now()
    {
        var schedule = ReminderSchedule.For(new DateOnly(2027, 1, 5), 30, Now);

        Assert.Equal([(ReminderStage.Ahead, Now), (ReminderStage.Due, At8(2027, 1, 5))], schedule);
    }

    [Fact]
    public void A_due_date_of_today_is_reminded_once_now()
    {
        Assert.Equal([(ReminderStage.Due, Now)], ReminderSchedule.For(new DateOnly(2026, 12, 17), 30, Now));
    }

    [Fact]
    public void A_due_date_already_past_is_not_reminded()
    {
        Assert.Empty(ReminderSchedule.For(new DateOnly(2026, 12, 16), 30, Now));
    }

    [Fact]
    public void No_notice_means_only_the_reminder_of_the_day()
    {
        Assert.Equal([(ReminderStage.Due, At8(2027, 3, 1))], ReminderSchedule.For(new DateOnly(2027, 3, 1), 0, Now));
    }

    [Fact]
    public void The_reminder_of_the_day_waits_for_8_when_it_is_still_early()
    {
        var early = new DateTimeOffset(2026, 12, 17, 6, 30, 0, Brasilia);

        Assert.Equal([(ReminderStage.Due, At8(2026, 12, 17))], ReminderSchedule.For(new DateOnly(2026, 12, 17), 30, early));
    }
}
