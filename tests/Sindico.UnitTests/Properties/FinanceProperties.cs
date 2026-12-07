using Sindico.Common.Service;
using Sindico.Common.Files;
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
}
