using Sindico.Service.Domain;
using FsCheck.Xunit;

namespace Sindico.UnitTests.Properties;

public class ServiceProperties
{
    private static readonly DateOnly Origin = new(2024, 1, 1);

    private static DateOnly Day(ushort offset) => Origin.AddDays(offset % 2000);
    private static DateOnly MonthFirst(byte offset) => Origin.AddMonths(offset % 60);

    /// <summary>
    ///     Verifies that the weeks of a month are whole Monday-to-Sunday weeks in a row, that every Monday lies in
    ///     the month and that the next month starts exactly where this one ends.
    /// </summary>
    [Property]
    public bool The_weeks_of_a_month_are_whole_follow_each_other_and_leave_no_gap(byte month)
    {
        var first = MonthFirst(month);
        var weeks = VisitSummary.Of(first, [], null, Origin).Weeks;

        return weeks.Count is 4 or 5
               && weeks.All(w => w.Start.DayOfWeek == DayOfWeek.Monday && w.End == w.Start.AddDays(6) && w.Start.Month == first.Month && w.Start.Year == first.Year)
               && weeks.Zip(weeks.Skip(1)).All(pair => pair.Second.Start == pair.First.End.AddDays(1))
               && weeks[^1].End.AddDays(1) == VisitSummary.FirstMonday(first.AddMonths(1));
    }

    /// <summary>
    ///     Verifies that a week is kept exactly when it has a visit, that a week not yet over is never missed, and
    ///     that the percentage, when there is one, is between 0 and 100.
    /// </summary>
    [Property]
    public bool A_week_is_kept_exactly_when_it_has_a_visit(byte month, ushort[] visits, ushort today)
    {
        var first = MonthFirst(month);
        var dates = (visits ?? []).Select(Day).ToList();
        var now = Day(today);

        var s = VisitSummary.Of(first, dates, dates.Count == 0 ? null : dates.Min(), now);

        return s.Weeks.All(w =>
                   w.Visits == dates.Count(d => d >= w.Start && d <= w.End)
                   && (w.State == WeekState.Kept) == (w.Visits > 0)
                   && (w.State != WeekState.Missed || w.End < now))
               && s.Kept == s.Weeks.Count(w => w.State == WeekState.Kept)
               && s.Missed == s.Weeks.Count(w => w.State == WeekState.Missed)
               && (s.KeptPercent is null ? s.Kept + s.Missed == 0 : s.KeptPercent is >= 0 and <= 100);
    }

    /// <summary>
    ///     Verifies that recording one more visit never lowers the number of kept weeks nor raises the missed ones.
    /// </summary>
    [Property]
    public bool One_more_visit_never_makes_the_month_worse(byte month, ushort[] visits, ushort extra, ushort today)
    {
        var first = MonthFirst(month);
        var dates = (visits ?? []).Select(Day).ToList();
        var more = dates.Append(Day(extra)).ToList();
        var now = Day(today);
        // The start of the count is held fixed, so that only the extra visit differs.
        var countingFrom = more.Min();

        var before = VisitSummary.Of(first, dates, countingFrom, now);
        var after = VisitSummary.Of(first, more, countingFrom, now);

        return after.Kept >= before.Kept && after.Missed <= before.Missed;
    }

    /// <summary>
    ///     Verifies that the result of a survey counts every answer once, keeps the average between the lowest and
    ///     the highest score and the satisfied share between 0 and 100.
    /// </summary>
    [Property]
    public bool The_result_of_a_survey_counts_every_answer_once(byte[] raw)
    {
        var scores = (raw ?? []).Select(b => b % 5 + 1).ToList();

        var r = SurveyResult.Of(scores);

        if (scores.Count == 0) return r is { Answers: 0, AverageTenths: null, SatisfiedPercent: null };
        return r.Answers == scores.Count
               && r.Counts.Sum() == scores.Count
               && r.AverageTenths >= scores.Min() * 10 && r.AverageTenths <= scores.Max() * 10
               && Math.Abs(r.AverageTenths!.Value - scores.Average() * 10) <= 0.5
               && r.SatisfiedPercent is >= 0 and <= 100
               && (r.SatisfiedPercent == 100) == scores.All(s => s >= Survey.SatisfiedFrom);
    }
}
