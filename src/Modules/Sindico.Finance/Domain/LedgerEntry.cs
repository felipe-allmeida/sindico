using Sindico.Common.Audit;
using Sindico.Common.Results;
using Sindico.Common.Security;
using Sindico.Common.Tenancy;

namespace Sindico.Finance.Domain;

public enum EntryKind { Income = 1, Expense = 2 }

/// <summary>
///     Specifies what an entry of the accounts is about.
/// </summary>
/// <remarks>
///     Values below 10 are income and the others are expenses, so the category alone says the kind of the entry.
/// </remarks>
public enum EntryCategory
{
    Fees = 1,
    Fines = 2,
    Rentals = 3,
    OtherIncome = 4,
    Staff = 10,
    Utilities = 11,
    Maintenance = 12,
    Cleaning = 13,
    Security = 14,
    Administration = 15,
    Insurance = 16,
    Taxes = 17,
    Works = 18,
    OtherExpense = 19,
}

/// <summary>
///     Provides the rules shared by every amount of money in the accounts.
/// </summary>
/// <remarks>
///     Amounts are whole cents of Brazilian real. The application records what was paid or received; it never moves
///     money.
/// </remarks>
public static class Money
{
    public const long MaxCents = 1_000_000_000;

    public static Error? Check(long cents) =>
        cents <= 0 ? FinanceErrors.InvalidAmount : cents > MaxCents ? FinanceErrors.AmountTooLarge : null;
}

/// <summary>
///     Represents money that came in or went out of the condo, as shown to every resident.
/// </summary>
/// <remarks>
///     An entry is never edited or deleted. A wrong entry is cancelled with a reason and stays visible, so the
///     accounts of a month cannot change without a trace.
/// </remarks>
public sealed class LedgerEntry : ITenantOwned, IChangeTracked
{
    public const int DescriptionMaxLength = 160;
    public const int SupplierMaxLength = 120;
    public const int ReasonMaxLength = 500;
    public const int BillMaxLength = 80;
    public const int UnitMaxLength = 20;
    public static readonly DateOnly EarliestDate = new(2000, 1, 1);

    private LedgerEntry() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public DateOnly Date { get; private set; }

    /// <summary>
    ///     Gets the account the entry belongs to: the label of a part of the building, or empty for the general account
    ///     that every part shares.
    /// </summary>
    public string Account { get; private set; } = "";
    public string Description { get; private set; } = "";
    public EntryCategory Category { get; private set; }
    public long AmountCents { get; private set; }
    public string? Supplier { get; private set; }
    public Guid? ReceiptFileId { get; private set; }
    public Guid RecordedByUserId { get; private set; }
    public DateTimeOffset RecordedAt { get; private set; }
    public DateTimeOffset? VoidedAt { get; private set; }
    public Guid? VoidedByUserId { get; private set; }
    public string? VoidReason { get; private set; }

    /// <summary>
    ///     Gets the first day of the month the entry refers to, when the statement it came from says so.
    /// </summary>
    /// <remarks>
    ///     An expense belongs to the month it refers to, whenever it was paid. An entry typed by the team has none.
    /// </remarks>
    public DateOnly? CompetenceMonth { get; private set; }

    /// <summary>
    ///     Gets the import that brought the entry from a statement of the administrator, if any.
    /// </summary>
    public Guid? ImportId { get; private set; }

    /// <summary>
    ///     Gets what identifies the line of a statement the entry came from, so the same line is never recorded twice.
    /// </summary>
    public string? ImportKey { get; private set; }

    /// <summary>
    ///     Gets the heading the administrator files the entry under in its statement, such as "ENERGIA ELETRICA".
    /// </summary>
    /// <remarks>
    ///     The same bill carries the same heading every month, whatever else its description says, so the months can
    ///     be compared.
    /// </remarks>
    public string? Bill { get; private set; }

    /// <summary>
    ///     Gets the unit that paid, when the entry is the payment of one unit.
    /// </summary>
    /// <remarks>
    ///     What a neighbour paid, and when, is personal: only who records the accounts reads these entries one by one.
    ///     Everyone else sees them inside the totals.
    /// </remarks>
    public string? Unit { get; private set; }

    public EntryKind Kind => KindOf(Category);
    public bool IsVoided => VoidedAt is not null;

    public static EntryKind KindOf(EntryCategory category) => (int)category < 10 ? EntryKind.Income : EntryKind.Expense;

    /// <summary>
    ///     Creates an entry.
    /// </summary>
    /// <param name="date">The day the money came in or went out.</param>
    /// <param name="description">What the entry is.</param>
    /// <param name="category">The name of an <see cref="EntryCategory" />.</param>
    /// <param name="amountCents">The amount in cents, always positive.</param>
    /// <param name="supplier">Who was paid, when it is an expense.</param>
    /// <param name="receiptFileId">The receipt, when it is an expense.</param>
    /// <param name="recordedBy">The person recording the entry.</param>
    /// <param name="today">The current date in the condo time zone.</param>
    /// <param name="now">The current instant.</param>
    /// <param name="account">The part of the building the entry belongs to, or nothing for the general account.</param>
    /// <returns>The entry, or the error that prevents creating it.</returns>
    public static Result<LedgerEntry> Create(
        DateOnly? date, string? description, string? category, long amountCents, string? supplier, Guid? receiptFileId,
        Guid recordedBy, DateOnly today, DateTimeOffset now, string? account = null)
    {
        var part = PartLabel.Normalize(account);
        if (part.Length > PartLabel.MaxLength) return FinanceErrors.UnknownAccount;
        if (date is not { } day || day < EarliestDate) return FinanceErrors.InvalidDate;
        if (day > today) return FinanceErrors.DateInFuture;
        var text = (description ?? "").Trim();
        if (text.Length == 0) return FinanceErrors.DescriptionRequired;
        if (text.Length > DescriptionMaxLength) return FinanceErrors.DescriptionTooLong;
        if (!EnumName.TryParse<EntryCategory>(category, out var c))
            return FinanceErrors.InvalidCategory;
        if (Money.Check(amountCents) is { } amountError) return amountError;
        var who = string.IsNullOrWhiteSpace(supplier) ? null : supplier.Trim();
        if (who is { Length: > SupplierMaxLength }) return FinanceErrors.SupplierTooLong;
        if (receiptFileId is not null && KindOf(c) == EntryKind.Income) return FinanceErrors.ReceiptOnlyForExpenses;

        return new LedgerEntry
        {
            Id = Guid.CreateVersion7(), Date = day, Account = part, Description = text, Category = c, AmountCents = amountCents,
            Supplier = who, ReceiptFileId = receiptFileId, RecordedByUserId = recordedBy, RecordedAt = now,
        };
    }

    /// <summary>
    ///     Creates an entry from a line of a statement of the administrator.
    /// </summary>
    /// <param name="line">The line as read from the file.</param>
    /// <param name="account">The part of the building the statement belongs to, or nothing for the general account.</param>
    /// <param name="importId">The import the line belongs to.</param>
    /// <param name="key">What identifies the line among every line already imported.</param>
    /// <param name="recordedBy">The person who confirmed the import.</param>
    /// <param name="today">The current date in the condo time zone.</param>
    /// <param name="now">The current instant.</param>
    /// <returns>The entry, or the error that prevents creating it.</returns>
    public static Result<LedgerEntry> Imported(
        StatementLine line, string? account, Guid importId, string key, Guid recordedBy, DateOnly today, DateTimeOffset now)
    {
        var description = line.Description.Trim();
        if (description.Length > DescriptionMaxLength) description = description[..DescriptionMaxLength].TrimEnd();
        var supplier = line.Supplier?.Trim();
        if (supplier is { Length: > SupplierMaxLength }) supplier = supplier[..SupplierMaxLength].TrimEnd();
        var created = Create(
            line.Date, description, CategoryGuess.Of(line.Kind, description).ToString(), line.AmountCents, supplier, null, recordedBy,
            today, now, account);
        if (!created.IsSuccess) return created;
        if (line.CompetenceMonth is { } month && (month < EarliestDate || month.Day != 1)) return FinanceErrors.InvalidCompetence;

        var entry = created.Value!;
        entry.CompetenceMonth = line.CompetenceMonth;
        entry.ImportId = importId;
        entry.ImportKey = key;
        entry.Bill = Cut(line.Bill, BillMaxLength);
        entry.Unit = Cut(line.Unit, UnitMaxLength);
        return entry;
    }

    private static string? Cut(string? text, int length)
    {
        var trimmed = text?.Trim();
        return string.IsNullOrEmpty(trimmed) ? null : trimmed.Length > length ? trimmed[..length].TrimEnd() : trimmed;
    }

    /// <summary>
    ///     Attaches the receipt to an expense recorded without one.
    /// </summary>
    public Error? AttachReceipt(Guid fileId)
    {
        if (Kind == EntryKind.Income) return FinanceErrors.ReceiptOnlyForExpenses;
        if (IsVoided) return FinanceErrors.AlreadyVoided;
        if (ReceiptFileId is not null) return FinanceErrors.ReceiptAlreadyAttached;
        ReceiptFileId = fileId;
        return null;
    }

    /// <summary>
    ///     Cancels the entry, which stays visible with the reason and stops counting in the totals.
    /// </summary>
    public Error? Void(string? reason, Guid by, DateTimeOffset now)
    {
        if (IsVoided) return FinanceErrors.AlreadyVoided;
        var text = (reason ?? "").Trim();
        if (text.Length == 0) return FinanceErrors.ReasonRequired;
        if (text.Length > ReasonMaxLength) return FinanceErrors.ReasonTooLong;
        VoidedAt = now;
        VoidedByUserId = by;
        VoidReason = text;
        return null;
    }
}

/// <summary>
///     Represents the totals of the entries of a month.
/// </summary>
/// <param name="IncomeCents">The sum of the income.</param>
/// <param name="ExpenseCents">The sum of the expenses.</param>
/// <param name="Expenses">The number of expenses.</param>
/// <param name="WithReceipt">The number of expenses that have a receipt.</param>
/// <remarks>
///     Cancelled entries are left out of every number.
/// </remarks>
public sealed record MonthTotals(long IncomeCents, long ExpenseCents, int Expenses, int WithReceipt)
{
    public long ResultCents => IncomeCents - ExpenseCents;

    /// <summary>
    ///     Gets the percent of expenses that have a receipt, rounded down, or <see langword="null" /> when the month
    ///     has no expense.
    /// </summary>
    public int? ReceiptPercent => Expenses == 0 ? null : (int)(WithReceipt * 100L / Expenses);

    public static MonthTotals Of(IEnumerable<LedgerEntry> entries)
    {
        long income = 0, expense = 0;
        int expenses = 0, withReceipt = 0;
        foreach (var e in entries)
        {
            if (e.IsVoided) continue;
            if (e.Kind == EntryKind.Income) { income += e.AmountCents; continue; }
            expense += e.AmountCents;
            expenses++;
            if (e.ReceiptFileId is not null) withReceipt++;
        }

        return new MonthTotals(income, expense, expenses, withReceipt);
    }
}
