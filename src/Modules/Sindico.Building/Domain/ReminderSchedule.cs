using Sindico.Common.Time;

namespace Sindico.Building.Domain;

/// <summary>
///     Specifies which reminder of an obligation is sent.
/// </summary>
public enum ReminderStage
{
    /// <summary>
    ///     The reminder sent the lead days before the due date.
    /// </summary>
    Ahead = 1,
    /// <summary>
    ///     The reminder sent on the due date.
    /// </summary>
    Due = 2,
}

/// <summary>
///     Decides when the reminders of an obligation are sent.
/// </summary>
/// <remarks>
///     <para>
///         A reminder goes at 8 in the morning of its day, in the time zone of the condo. One whose moment already
///         passed goes now.
///     </para>
///     <para>
///         A due date already past gets no reminder, and neither does the notice of a due date whose day already
///         started, so a building that just set up its agenda is not flooded with messages.
///     </para>
/// </remarks>
public static class ReminderSchedule
{
    /// <summary>
    ///     The hour of the day reminders are sent at.
    /// </summary>
    public static readonly TimeOnly Hour = new(8, 0);

    public static IReadOnlyList<(ReminderStage Stage, DateTimeOffset At)> For(DateOnly dueDate, int leadDays, DateTimeOffset now)
    {
        var today = CondoCalendar.DateOf(now);
        if (dueDate < today) return [];

        var due = AtHour(dueDate);
        List<(ReminderStage, DateTimeOffset)> schedule = [];
        if (leadDays > 0 && dueDate > today) schedule.Add((ReminderStage.Ahead, Latest(AtHour(dueDate.AddDays(-leadDays)), now)));
        schedule.Add((ReminderStage.Due, Latest(due, now)));
        return schedule;
    }

    private static DateTimeOffset AtHour(DateOnly date) => CondoCalendar.StartOf(date) + Hour.ToTimeSpan();

    private static DateTimeOffset Latest(DateTimeOffset a, DateTimeOffset b) => a > b ? a : b;
}
