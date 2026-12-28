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

    private static readonly DayOfWeek[] Weekdays = Enum.GetValues<DayOfWeek>();

    private static TimeOnly Minute(ushort minute) => TimeOnly.FromTimeSpan(TimeSpan.FromMinutes(minute % 1440));

    /// <summary>
    ///     Returns a week of hours out of generated numbers: each bit of <paramref name="open" /> tells whether a day
    ///     opens, and its times come from the seeds.
    /// </summary>
    private static WeekHours Week(byte open, ushort opens, ushort closes) =>
        WeekHours.Create(Weekdays.Where(d => (open >> (int)d & 1) == 1).Select(d => new DayHours(d, Minute((ushort)(opens + 97 * (int)d)), Minute((ushort)(closes + 211 * (int)d))))).Value!;

    private static DateTime Moment(ushort day, ushort minute) => Origin.AddDays(day % 3000).ToDateTime(Minute(minute));

    /// <summary>
    ///     Tells, minute by minute and without the rule under test, whether an area is open at a moment: inside the
    ///     hours of its own day, or inside the night that started the day before.
    /// </summary>
    private static bool OpenAt(WeekHours week, DateTime at)
    {
        var minute = at.Hour * 60 + at.Minute;
        bool Inside(DayHours? d, int from) =>
            d is not null && from >= d.Opens.Hour * 60 + d.Opens.Minute && from < d.Closes.Hour * 60 + d.Closes.Minute + (d.Closes <= d.Opens ? 1440 : 0);
        return Inside(week.On(at.DayOfWeek), minute) || Inside(week.On(at.AddDays(-1).DayOfWeek), minute + 1440);
    }

    /// <summary>
    ///     Verifies that an area is told as open exactly at the moments inside its hours, the night that started the
    ///     day before included, and that one without hours is never told as open or closed.
    /// </summary>
    [Property]
    public bool An_area_is_open_exactly_inside_its_hours(byte open, ushort opens, ushort closes, ushort day, ushort minute)
    {
        var week = Week(open, opens, closes);
        var state = AreaSituation.Of(week, Moment(day, minute)).State;

        return week.IsEmpty ? state == AreaState.MissingHours : state == AreaState.Open == OpenAt(week, Moment(day, minute));
    }

    /// <summary>
    ///     Verifies that the time told with the situation is the one that changes it: an open area is still open a
    ///     minute before it and is not open by the same hours at it, and one that opens later is open at it.
    /// </summary>
    [Property]
    public bool The_time_told_is_the_one_the_situation_changes_at(byte open, ushort opens, ushort closes, ushort day, ushort minute)
    {
        var week = Week(open, opens, closes);
        var now = Moment(day, minute);
        var situation = AreaSituation.Of(week, now);
        if (situation.At is not { } at) return situation.State is AreaState.MissingHours or AreaState.ClosedToday;

        var next = now.Date.Add(at.ToTimeSpan());
        if (next <= now) next = next.AddDays(1);
        return situation.State switch
        {
            AreaState.Open => OpenAt(week, next.AddMinutes(-1)),
            AreaState.OpensLater => next.Date == now.Date && OpenAt(week, next) && !OpenAt(week, now),
            _ => false,
        };
    }

    /// <summary>
    ///     Verifies that the hours of a week read back from the text they are kept as are the same, in at most the
    ///     length the column takes.
    /// </summary>
    [Property]
    public bool The_hours_of_a_week_are_read_back_as_they_were_kept(byte open, ushort opens, ushort closes)
    {
        var week = Week(open, opens, closes);

        return week.Stored.Length <= WeekHours.StoredMaxLength && WeekHours.Parse(week.Stored).Days.SequenceEqual(week.Days);
    }

    /// <summary>
    ///     Verifies that a date takes a booking by the hours exactly when its day of the week opens, or when no hours
    ///     were told.
    /// </summary>
    [Property]
    public bool A_date_opens_exactly_when_its_day_of_the_week_does(byte open, ushort opens, ushort closes, ushort day)
    {
        var week = Week(open, opens, closes);
        var date = Day(day);

        return week.OpensOn(date) == (week.IsEmpty || week.Days.Any(d => d.Day == date.DayOfWeek));
    }

    /// <summary>
    ///     Verifies that a closure covers exactly the days from its first to its last, and that on those days an area
    ///     with hours is closed until the last one, whatever the hours and the time.
    /// </summary>
    [Property]
    public bool A_closure_closes_exactly_its_days(byte open, ushort opens, ushort closes, ushort first, byte length, ushort day, ushort minute)
    {
        var week = Week(open, opens, closes);
        var (from, moment) = (Day(first), Moment(day, minute));
        var closure = AreaClosure.Create(Guid.NewGuid(), from, from.AddDays(length), null, from, Now).Value!;
        var date = DateOnly.FromDateTime(moment);
        var inside = from <= date && date <= from.AddDays(length);
        var area = CommonArea.Create("x", "", null, BookingRules.NotBooked, "", Now).Value!;
        area.ChangeHours(week);
        var situation = area.SituationAt(moment, closure);

        if (closure.Covers(date) != inside) return false;
        if (week.IsEmpty) return situation.State == AreaState.MissingHours;
        return inside ? situation == new AreaSituation(AreaState.ClosedUntil, Until: closure.LastDay) : situation == AreaSituation.Of(week, moment);
    }

    /// <summary>
    ///     Verifies that after reopening on a day the closure never covers that day or a later one, and still covers
    ///     the days it had already closed.
    /// </summary>
    [Property]
    public bool A_reopened_closure_never_covers_today_or_later(ushort first, byte length, byte after, byte ahead)
    {
        var from = Day(first);
        var closure = AreaClosure.Create(Guid.NewGuid(), from, from.AddDays(length), null, from, Now).Value!;
        var today = from.AddDays(after % (length + 2));
        var kept = closure.Reopen(today);

        if (!kept) return today <= from;
        return !closure.Covers(today.AddDays(ahead)) && closure.Covers(from) && closure.LastDay == (today <= from.AddDays(length) ? today.AddDays(-1) : from.AddDays(length));
    }
}
