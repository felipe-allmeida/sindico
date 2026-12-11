using System.Security.Cryptography;
using System.Text;
using Sindico.Common.Audit;
using Sindico.Common.Results;
using Sindico.Common.Security;
using Sindico.Common.Tenancy;

namespace Sindico.Finance.Domain;

/// <summary>
///     Specifies why a group of expenses is pointed out for the team to check.
/// </summary>
public enum FindingKind
{
    /// <summary>The same payment appears more than once in the month.</summary>
    Duplicate = 1,

    /// <summary>The expense is far above what it was in the months before.</summary>
    AboveAverage = 2,

    /// <summary>A maintenance bill mentions a part or material charged inside it.</summary>
    PartsInMaintenance = 3,

    /// <summary>The expense was recorded in a month other than the one it refers to.</summary>
    OutOfCompetence = 4,
}

/// <summary>
///     Represents something in the accounts of a month that departs from the usual, for the team to check.
/// </summary>
/// <param name="Kind">Why it is pointed out.</param>
/// <param name="Account">The account of the entries.</param>
/// <param name="EntryIds">The entries involved, in a stable order.</param>
/// <param name="AmountCents">The amount in question: the repeated payment, the total of the month or the expense.</param>
/// <param name="ReferenceCents">The average of the earlier months, for an expense above the average.</param>
/// <param name="CompetenceMonth">The month the expense refers to, for an expense out of its month.</param>
/// <remarks>
///     A finding is a question, not an accusation: it is computed from the entries every time and is never stored.
///     Only what the team said about it is stored, in <see cref="FindingReview" />.
/// </remarks>
public sealed record Finding(
    FindingKind Kind, string Account, IReadOnlyList<Guid> EntryIds, long AmountCents, long? ReferenceCents = null,
    DateOnly? CompetenceMonth = null)
{
    /// <summary>
    ///     Gets what identifies the finding: its kind and its entries. The same entries always give the same key, so
    ///     a review stays attached to what was reviewed.
    /// </summary>
    public string Key { get; } = Convert.ToHexStringLower(
        SHA256.HashData(Encoding.UTF8.GetBytes((int)Kind + ":" + string.Join(',', EntryIds.Order()))));
}

/// <summary>
///     Provides the rules that point out what departs from the usual in the expenses of a month.
/// </summary>
/// <remarks>
///     Every rule is plain arithmetic over the entries, so it costs nothing to run when the screen opens and no
///     statement is sent to a model. Cancelled entries and income are never looked at.
/// </remarks>
public static class Anomalies
{
    /// <summary>Two amounts count as the same payment when they differ by at most this percent of the larger.</summary>
    public const int NearPercent = 1;

    /// <summary>How many earlier months the average looks at.</summary>
    public const int HistoryMonths = 6;

    /// <summary>How many of those months must have the expense for an average to exist.</summary>
    /// <remarks>One is enough: a bill that doubles from one month to the next is worth a look.</remarks>
    public const int MinHistory = 1;

    /// <summary>An expense is above the average from this percent of it.</summary>
    public const int AbovePercent = 150;

    /// <summary>A difference below this amount is never pointed out.</summary>
    public const long MinDifferenceCents = 100_00;

    private static readonly string[] PartWords =
        ["peca", "pecas", "material", "materiais", "reposicao", "substituicao", "troca", "componente", "componentes"];

    private static DateOnly MonthOf(DateOnly day) => new(day.Year, day.Month, 1);

    private static bool Counts(LedgerEntry e) => !e.IsVoided && e.Kind == EntryKind.Expense;

    /// <summary>
    ///     Returns what makes two entries the same bill: the heading of the administrator when the statement carries
    ///     one, or else the description without numbers, so "Energia 10/2026" and "Energia 11/2026" are one bill.
    /// </summary>
    public static string BillOf(LedgerEntry e) =>
        PlainText.Of(e.Bill) is { Length: > 0 } heading ? heading : PlainText.WithoutNumbers(e.Description);

    /// <summary>
    ///     Returns whether two amounts are equal or very close.
    /// </summary>
    public static bool Near(long a, long b) => Math.Abs(a - b) * 100 <= Math.Max(a, b) * NearPercent;

    /// <summary>
    ///     Returns every finding of a month.
    /// </summary>
    /// <param name="month">The first day of the month.</param>
    /// <param name="entries">The entries of the month and of the <see cref="HistoryMonths" /> months before it.</param>
    public static IReadOnlyList<Finding> Of(DateOnly month, IEnumerable<LedgerEntry> entries)
    {
        var live = entries.Where(Counts).ToList();
        var current = live.Where(e => MonthOf(e.Date) == month).OrderBy(e => e.Date).ThenBy(e => e.Id).ToList();
        var history = live.Where(e => e.Date < month && e.Date >= month.AddMonths(-HistoryMonths)).ToList();

        return [.. Duplicates(current), .. AboveAverage(current, history), .. PartsInMaintenance(current), .. OutOfCompetence(current)];
    }

    /// <summary>
    ///     Returns the payments that appear more than once: same account, same supplier, description or heading of
    ///     the administrator, and an equal or very close amount.
    /// </summary>
    public static IEnumerable<Finding> Duplicates(IReadOnlyList<LedgerEntry> month)
    {
        var groups = new List<List<LedgerEntry>>();
        foreach (var entry in month.Where(Counts))
        {
            var group = groups.FirstOrDefault(g => g.Any(other => SamePayment(other, entry)));
            if (group is null) groups.Add([entry]);
            else group.Add(entry);
        }

        return groups.Where(g => g.Count > 1)
            .Select(g => new Finding(FindingKind.Duplicate, g[0].Account, [.. g.Select(e => e.Id)], g.Max(e => e.AmountCents)));
    }

    private static bool SamePayment(LedgerEntry a, LedgerEntry b)
    {
        if (a.Account != b.Account || !Near(a.AmountCents, b.AmountCents)) return false;
        var sameSupplier = a.Supplier is not null && b.Supplier is not null && PlainText.Of(a.Supplier) == PlainText.Of(b.Supplier);
        var sameHeading = a.Bill is not null && b.Bill is not null && PlainText.Of(a.Bill) == PlainText.Of(b.Bill);
        return sameSupplier || sameHeading || PlainText.Of(a.Description) == PlainText.Of(b.Description);
    }

    /// <summary>
    ///     Returns the expenses whose total in the month is far above the average of the earlier months that had them.
    /// </summary>
    /// <remarks>
    ///     Expenses are matched by account and by <see cref="BillOf" />.
    /// </remarks>
    public static IEnumerable<Finding> AboveAverage(IReadOnlyList<LedgerEntry> month, IReadOnlyList<LedgerEntry> history)
    {
        static (string, string) Bill(LedgerEntry e) => (e.Account, BillOf(e));

        var past = history.Where(Counts).GroupBy(Bill).ToDictionary(
            g => g.Key, g => g.GroupBy(e => MonthOf(e.Date)).Select(m => m.Sum(e => e.AmountCents)).ToList());

        foreach (var bill in month.Where(Counts).GroupBy(Bill))
        {
            if (bill.Key.Item2.Length == 0 || !past.TryGetValue(bill.Key, out var months) || months.Count < MinHistory) continue;
            var average = months.Sum() / months.Count;
            var total = bill.Sum(e => e.AmountCents);
            if (total * 100 >= average * AbovePercent && total - average >= MinDifferenceCents)
                yield return new Finding(FindingKind.AboveAverage, bill.Key.Item1, [.. bill.Select(e => e.Id)], total, average);
        }
    }

    /// <summary>
    ///     Returns the maintenance expenses whose description mentions a part or material.
    /// </summary>
    /// <remarks>
    ///     A maintenance contract usually covers labour; a part charged inside its bill is worth a look at the
    ///     contract. The rule reads only the description the administrator typed. An expense the administrator already
    ///     files under a heading of material, such as "MANUTENCAO GERAL - MATERIAL", hides nothing and is left out.
    /// </remarks>
    public static IEnumerable<Finding> PartsInMaintenance(IReadOnlyList<LedgerEntry> month) =>
        month.Where(e => Counts(e) && e.Category == EntryCategory.Maintenance && !MentionsPart(e.Bill) && MentionsPart(e.Description))
            .Select(e => new Finding(FindingKind.PartsInMaintenance, e.Account, [e.Id], e.AmountCents));

    /// <summary>
    ///     Returns whether a description mentions a part or material.
    /// </summary>
    public static bool MentionsPart(string? description) =>
        PlainText.WithoutNumbers(description).Split(' ').Any(word => PartWords.Contains(word, StringComparer.Ordinal));

    /// <summary>
    ///     Returns the expenses recorded in a month other than the one they refer to.
    /// </summary>
    public static IEnumerable<Finding> OutOfCompetence(IReadOnlyList<LedgerEntry> month) =>
        month.Where(e => Counts(e) && e.CompetenceMonth is { } competence && competence != MonthOf(e.Date))
            .Select(e => new Finding(FindingKind.OutOfCompetence, e.Account, [e.Id], e.AmountCents, null, e.CompetenceMonth));
}

/// <summary>
///     Specifies what the team concluded about a finding.
/// </summary>
public enum FindingVerdict
{
    /// <summary>Checked, and it is right.</summary>
    Cleared = 1,

    /// <summary>Checked, and it is a problem to take to the administrator.</summary>
    Problem = 2,
}

/// <summary>
///     Represents what the team said about a finding, with a note.
/// </summary>
/// <remarks>
///     There is one review per finding. Reviewing again replaces the verdict and the note; the change log keeps the
///     earlier ones.
/// </remarks>
public sealed class FindingReview : ITenantOwned, IChangeTracked
{
    public const int NoteMaxLength = 500;
    public const int KeyLength = 64;

    private FindingReview() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }

    /// <summary>
    ///     Gets the key of the finding the review is about.
    /// </summary>
    public string FindingKey { get; private set; } = "";
    public FindingVerdict Verdict { get; private set; }
    public string Note { get; private set; } = "";
    public Guid ReviewedByUserId { get; private set; }
    public DateTimeOffset ReviewedAt { get; private set; }

    /// <summary>
    ///     Creates the review of a finding.
    /// </summary>
    /// <param name="finding">The finding reviewed.</param>
    /// <param name="verdict">The name of a <see cref="FindingVerdict" />.</param>
    /// <param name="note">What the team found out, which may be empty.</param>
    /// <param name="by">The person reviewing.</param>
    /// <param name="now">The current instant.</param>
    /// <returns>The review, or the error that prevents creating it.</returns>
    public static Result<FindingReview> Create(Finding finding, string? verdict, string? note, Guid by, DateTimeOffset now)
    {
        var review = new FindingReview { Id = Guid.CreateVersion7(), FindingKey = finding.Key };
        return review.Change(verdict, note, by, now) is { } error ? error : review;
    }

    /// <summary>
    ///     Replaces the verdict and the note.
    /// </summary>
    public Error? Change(string? verdict, string? note, Guid by, DateTimeOffset now)
    {
        if (!EnumName.TryParse<FindingVerdict>(verdict, out var v)) return FinanceErrors.InvalidVerdict;
        var text = (note ?? "").Trim();
        if (text.Length > NoteMaxLength) return FinanceErrors.NoteTooLong;
        Verdict = v;
        Note = text;
        ReviewedByUserId = by;
        ReviewedAt = now;
        return null;
    }
}
