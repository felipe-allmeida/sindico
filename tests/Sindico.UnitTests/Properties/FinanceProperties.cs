using Sindico.Common.Service;
using Sindico.Common.Files;
using Sindico.Common.Infrastructure.Storage;
using Sindico.Finance.Domain;
using FsCheck.Xunit;

namespace Sindico.UnitTests.Properties;

public class FinanceProperties
{
    private static readonly DateOnly Today = new(2026, 12, 7);
    private static readonly DateTimeOffset Now = new(2026, 12, 7, 13, 0, 0, TimeSpan.Zero);
    private static readonly Guid Staff = Guid.CreateVersion7();
    private static readonly string[] Categories = Enum.GetNames<EntryCategory>();

    /// <summary>
    ///     Builds an entry from arbitrary numbers; odd seeds carry a receipt when the entry is an expense.
    /// </summary>
    private static LedgerEntry Entry(ushort seed)
    {
        var category = Categories[seed % Categories.Length];
        var expense = LedgerEntry.KindOf(Enum.Parse<EntryCategory>(category)) == EntryKind.Expense;
        var receipt = expense && seed % 2 == 1 ? Guid.CreateVersion7() : (Guid?)null;
        var entry = LedgerEntry.Create(Today, "x", category, seed + 1L, null, receipt, Staff, Today, Now).Value!;
        if (seed % 7 == 0) entry.Void("x", Staff, Now);
        return entry;
    }

    /// <summary>
    ///     Verifies that the totals of a month are the sums of its live entries and that the receipt percent stays
    ///     within 0 and 100.
    /// </summary>
    [Property]
    public bool Month_totals_are_the_sums_of_the_live_entries(ushort[] seeds)
    {
        var entries = (seeds ?? []).Select(Entry).ToList();
        var live = entries.Where(e => !e.IsVoided).ToList();

        var totals = MonthTotals.Of(entries);

        return totals.IncomeCents == live.Where(e => e.Kind == EntryKind.Income).Sum(e => e.AmountCents)
               && totals.ExpenseCents == live.Where(e => e.Kind == EntryKind.Expense).Sum(e => e.AmountCents)
               && totals.ResultCents == totals.IncomeCents - totals.ExpenseCents
               && totals.Expenses == live.Count(e => e.Kind == EntryKind.Expense)
               && totals.WithReceipt <= totals.Expenses
               && totals.ReceiptPercent is null == (totals.Expenses == 0)
               && totals.ReceiptPercent is null or (>= 0 and <= 100);
    }

    /// <summary>
    ///     Verifies that cancelling entries never changes the totals of the entries that were not cancelled.
    /// </summary>
    [Property]
    public bool Adding_cancelled_entries_changes_no_total(ushort[] seeds, ushort[] cancelled)
    {
        var entries = (seeds ?? []).Select(Entry).ToList();
        var extra = (cancelled ?? []).Select(Entry).ToList();
        foreach (var e in extra) e.Void("x", Staff, Now);

        return MonthTotals.Of(entries) == MonthTotals.Of([.. entries, .. extra]);
    }

    /// <summary>
    ///     Verifies that a decision without a justification is accepted only with three quotes or more and for a
    ///     quote that no other undercuts.
    /// </summary>
    [Property]
    public bool A_decision_without_justification_means_three_quotes_and_the_cheapest(byte[] amounts, byte pick)
    {
        var procurement = Procurement.Create("x", null, Staff, Now).Value!;
        var quotes = new List<Quote>();
        foreach (var a in (amounts ?? []).Take(Procurement.MaxQuotes))
            quotes.Add(procurement.AddQuote(quotes.Count, "x", a + 1L, null, null, Now).Value!);
        if (quotes.Count == 0) return true;
        var chosen = quotes[pick % quotes.Count];

        var accepted = procurement.Decide(quotes, chosen.Id, null, Staff, Now) is null;

        return accepted == (quotes.Count >= ServiceTerms.DefaultRequiredQuotes && chosen.AmountCents == quotes.Min(q => q.AmountCents));
    }

    /// <summary>
    ///     Verifies that a cleaned file name never has a folder separator or a control character and fits the limit.
    /// </summary>
    [Property]
    public bool A_clean_name_has_no_folder_and_fits(string? name)
    {
        var clean = StoredFile.CleanName(name);

        return clean.Length is > 0 and <= StoredFile.NameMaxLength
               && !clean.Contains('/') && !clean.Contains('\\') && !clean.Any(char.IsControl);
    }

    /// <summary>
    ///     Verifies that a key accepted by the disk store never has a parent folder step or a rooted path.
    /// </summary>
    [Property]
    public bool A_valid_key_never_leaves_the_root(string? key)
    {
        var k = key ?? "";
        return !DiskFileStore.IsValidKey(k) || (!k.Contains("..") && !Path.IsPathRooted(k) && !k.Contains('\\'));
    }

    /// <summary>
    ///     Builds a statement line from arbitrary numbers, with few distinct values so that equal lines are common.
    /// </summary>
    private static StatementLine Line(byte seed) => new(
        new DateOnly(2026, 11, 1 + seed % 3), seed % 2 == 0 ? "Energia" : "Limpeza", null, null,
        seed % 5 == 0 ? EntryKind.Income : EntryKind.Expense, 100 + seed % 2);

    /// <summary>
    ///     Verifies that every line of a statement gets its own key and that importing the same statement again, or
    ///     a longer one that starts with it, never records a line twice.
    /// </summary>
    [Property]
    public bool Importing_a_statement_again_never_repeats_an_entry(byte[] seeds, byte[] more)
    {
        var first = new ParsedStatement(null, [.. (seeds ?? []).Select(Line)], null, null, null, null);
        var longer = first with { Lines = [.. first.Lines, .. (more ?? []).Select(Line)] };
        var plan = ImportPlan.Of(first, "Residencial", new HashSet<string>(), Guid.NewGuid(), Staff, Today, Now);
        var known = plan.Entries.Select(e => e.ImportKey!).ToHashSet();

        var again = ImportPlan.Of(first, "residencial", known, Guid.NewGuid(), Staff, Today, Now);
        var extended = ImportPlan.Of(longer, "Residencial", known, Guid.NewGuid(), Staff, Today, Now);

        return known.Count == first.Lines.Count
               && plan.Count(ImportLineStatus.New) == first.Lines.Count
               && again.Count(ImportLineStatus.Repeated) == first.Lines.Count
               && !again.Entries.Any()
               && extended.Count(ImportLineStatus.New) == longer.Lines.Count - first.Lines.Count;
    }

    /// <summary>
    ///     Verifies that being the same payment does not depend on the order of the two amounts and that an amount
    ///     is always the same payment as itself.
    /// </summary>
    [Property]
    public bool Near_amounts_do_not_depend_on_the_order(uint a, uint b) =>
        Anomalies.Near(a, b) == Anomalies.Near(b, a) && Anomalies.Near(a, a);

    /// <summary>
    ///     Verifies that every finding of a month points only at live expenses of that month and that no entry is in
    ///     two findings of the same kind.
    /// </summary>
    [Property]
    public bool Findings_point_only_at_live_expenses_of_the_month(byte[] seeds)
    {
        var month = new DateOnly(2026, 11, 1);
        var entries = (seeds ?? []).Select((seed, i) =>
        {
            var line = Line(seed) with { Date = new DateOnly(2026, 9 + seed % 3, 1 + seed % 28), CompetenceMonth = seed % 4 == 0 ? new DateOnly(2026, 10, 1) : null };
            var entry = LedgerEntry.Imported(line, seed % 7 == 0 ? "Comercial" : null, Guid.NewGuid(), i.ToString(), Staff, Today, Now).Value!;
            if (seed % 11 == 0) entry.Void("x", Staff, Now);
            return entry;
        }).ToList();
        var byId = entries.ToDictionary(e => e.Id);

        var findings = Anomalies.Of(month, entries);

        return findings.All(f => f.EntryIds.Count > 0 && f.EntryIds.All(id =>
                   byId[id] is { IsVoided: false, Kind: EntryKind.Expense } e && e.Date.Month == 11 && e.Account == f.Account))
               && findings.GroupBy(f => f.Kind).All(g => g.SelectMany(f => f.EntryIds).Distinct().Count() == g.Sum(f => f.EntryIds.Count))
               && findings.Select(f => f.Key).Distinct().Count() == findings.Count;
    }
}
