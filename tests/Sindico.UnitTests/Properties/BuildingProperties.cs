using Sindico.Common.Time;
using Sindico.Building.Domain;
using FsCheck.Xunit;

namespace Sindico.UnitTests.Properties;

public class BuildingProperties
{
    private static readonly DateOnly Origin = new(2026, 1, 1);
    private static readonly DateTimeOffset Now = new(2026, 12, 7, 13, 0, 0, TimeSpan.Zero);
    private static readonly Guid Staff = Guid.CreateVersion7();

    private static DateOnly Day(ushort offset) => Origin.AddDays(offset % 3000);

    private static Obligation New(ushort due, byte recurrence) =>
        Obligation.Create("x", "Other", Day(due), Obligation.Recurrences[recurrence % Obligation.Recurrences.Count], null, Staff, Now).Value!;

    /// <summary>
    ///     Verifies that an open obligation is in exactly one state, decided only by the days to the due date.
    /// </summary>
    [Property]
    public bool The_state_is_decided_by_the_days_to_the_due_date(ushort due, ushort today)
    {
        var o = New(due, 0);
        var days = o.DueDate!.Value.DayNumber - Day(today).DayNumber;

        var expected = days < 0 ? ObligationState.Overdue : days <= o.LeadDays ? ObligationState.DueSoon : ObligationState.Ok;
        return o.StateAt(Day(today)) == expected;
    }

    /// <summary>
    ///     Verifies that an obligation becomes due soon exactly its own number of lead days before the due date.
    /// </summary>
    [Property]
    public bool Due_soon_starts_exactly_lead_days_before(ushort due, byte lead)
    {
        var leadDays = lead % (Obligation.MaxLeadDays + 1);
        var dueDate = Day(due).AddDays(200);
        var o = Obligation.Create("x", "Other", dueDate, 12, null, Staff, Now, leadDays).Value!;

        return o.StateAt(dueDate.AddDays(-leadDays - 1)) == ObligationState.Ok
               && o.StateAt(dueDate.AddDays(-leadDays)) == ObligationState.DueSoon
               && o.StateAt(dueDate.AddDays(1)) == ObligationState.Overdue;
    }

    /// <summary>
    ///     Verifies that doing a repeating obligation always moves the due date after the day it was done and keeps
    ///     it open, while one that happens once is closed with its due date untouched.
    /// </summary>
    [Property]
    public bool Doing_an_obligation_schedules_the_next_one_or_closes_it(ushort due, byte recurrence, ushort doneBefore)
    {
        var o = New(due, recurrence);
        var before = o.DueDate;
        var today = Day(ushort.MaxValue);
        var doneOn = today.AddDays(-(doneBefore % 400));

        var done = o.Complete(doneOn, "Empresa Modelo", null, null, Staff, today, Now).Value!;

        return done.DueDate == before
               && done.OnTime == (doneOn <= before)
               && o.LastDoneOn == doneOn
               && (o.RecurrenceMonths == 0
                   ? o.IsClosed && o.DueDate == before
                   : !o.IsClosed && o.DueDate == doneOn.AddMonths(o.RecurrenceMonths) && o.DueDate > doneOn);
    }

    /// <summary>
    ///     Verifies that the summary never counts more overdue and due-soon obligations than there are open ones, and
    ///     that closed obligations count nowhere.
    /// </summary>
    [Property]
    public bool The_summary_counts_each_open_obligation_at_most_once(ushort[] dues, ushort today)
    {
        var obligations = (dues ?? []).Select((d, i) =>
        {
            var o = New(d, 0);
            if (i % 3 == 0) o.Cancel("x", Now);
            return o;
        }).ToList();

        var s = ObligationSummary.Of(obligations, Day(today));

        return s.Open == obligations.Count(o => !o.IsClosed) && s.Overdue >= 0 && s.DueSoon >= 0 && s.Overdue + s.DueSoon <= s.Open;
    }

    /// <summary>
    ///     Verifies that the reminders of a due date never go before now, come once per stage, give nothing for a past
    ///     due date, and that the one of the day goes at 8 in the morning, or now when that moment passed.
    /// </summary>
    [Property]
    public bool Reminders_never_go_before_now_nor_twice_nor_for_a_past_due_date(ushort due, ushort day, ushort minute, byte lead)
    {
        var dueDate = Day(due);
        var leadDays = lead % (Obligation.MaxLeadDays + 1);
        var now = CondoCalendar.StartOf(Day(day)) + TimeSpan.FromMinutes(minute % 1440);
        var today = CondoCalendar.DateOf(now);
        var schedule = ReminderSchedule.For(dueDate, leadDays, now);

        if (dueDate < today) return schedule.Count == 0;
        var eight = CondoCalendar.StartOf(dueDate) + ReminderSchedule.Hour.ToTimeSpan();
        var dueAt = schedule.Single(s => s.Stage == ReminderStage.Due).At;
        var ahead = schedule.Where(s => s.Stage == ReminderStage.Ahead).ToList();
        return schedule.All(s => s.At >= now)
            && schedule.Count == 1 + ahead.Count
            && dueAt == (eight > now ? eight : now)
            && ahead.Count == (leadDays > 0 && dueDate > today ? 1 : 0)
            && ahead.All(a => a.At <= dueAt);
    }

    /// <summary>
    ///     Verifies that a correction is accepted exactly when a new obligation with the same values would be, with the
    ///     same reason when refused, and that an accepted one leaves the obligation as that new one would be.
    /// </summary>
    [Property]
    public bool A_correction_is_accepted_exactly_when_a_new_obligation_is(string? title, byte category, ushort due, sbyte recurrence, string? notes, short lead)
    {
        var name = category % 8 == 7 ? "Taxes" : ((ObligationCategory)(category % 8)).ToString();
        var dueDate = due % 7 == 0 ? (DateOnly?)null : Day(due);
        var fresh = Obligation.Create(title, name, dueDate, recurrence, notes, Staff, Now, lead);
        var o = New(100, 4);

        var error = o.Correct(title, name, dueDate, recurrence, notes, lead);

        if (!fresh.IsSuccess) return error == fresh.Error && o.Title == "x" && o.DueDate == Day(100);
        var f = fresh.Value!;
        return error is null
            && (o.Title, o.Category, o.DueDate, o.RecurrenceMonths, o.Notes, o.LeadDays) == (f.Title, f.Category, f.DueDate, f.RecurrenceMonths, f.Notes, f.LeadDays);
    }

    /// <summary>
    ///     Verifies that correcting an obligation never changes a record of when it was done: the day, the due date it
    ///     had then, and so whether it was on time, nor the day it was last done.
    /// </summary>
    [Property]
    public bool A_correction_never_changes_what_was_recorded(ushort due, ushort done, ushort corrected, byte recurrence, byte lead)
    {
        var o = Obligation.Create("x", "Other", Day(due), 12, null, Staff, Now).Value!;
        var record = o.Complete(Day(done), "y", null, null, Staff, Origin.AddDays(3000), Now).Value!;
        var before = (record.DoneOn, record.DueDate, record.OnTime, o.LastDoneOn);

        var error = o.Correct("z", "Inspection", Day(corrected), Obligation.Recurrences[recurrence % Obligation.Recurrences.Count], null, lead % (Obligation.MaxLeadDays + 1));

        return error is null && o.DueDate == Day(corrected) && before == (record.DoneOn, record.DueDate, record.OnTime, o.LastDoneOn);
    }
}
