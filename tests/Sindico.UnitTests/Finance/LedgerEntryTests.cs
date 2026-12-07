using Sindico.Finance;
using Sindico.Finance.Domain;

namespace Sindico.UnitTests.Finance;

public class LedgerEntryTests
{
    private static readonly DateOnly Today = new(2026, 12, 7);
    private static readonly DateTimeOffset Now = new(2026, 12, 7, 13, 0, 0, TimeSpan.Zero);
    private static readonly Guid Staff = Guid.CreateVersion7();
    private static readonly Guid File = Guid.CreateVersion7();

    private static LedgerEntry Expense(Guid? receipt = null, long cents = 45_000) =>
        LedgerEntry.Create(Today, " Conserto do portão ", "Maintenance", cents, " Serralheria Sul ", receipt, Staff, Today, Now).Value!;

    private static LedgerEntry Income(long cents = 1_200_000) =>
        LedgerEntry.Create(Today.AddDays(-2), "Taxas de dezembro", "Fees", cents, null, null, Staff, Today, Now).Value!;

    [Fact]
    public void An_expense_keeps_what_was_paid_to_whom_and_who_recorded_it()
    {
        var e = Expense(File);

        Assert.Equal((Today, "Conserto do portão", EntryCategory.Maintenance, 45_000L, "Serralheria Sul"),
            (e.Date, e.Description, e.Category, e.AmountCents, e.Supplier));
        Assert.Equal((EntryKind.Expense, (Guid?)File, Staff, Now), (e.Kind, e.ReceiptFileId, e.RecordedByUserId, e.RecordedAt));
        Assert.False(e.IsVoided);
        Assert.NotEqual(Guid.Empty, e.Id);
    }

    [Theory]
    [InlineData("Fees", EntryKind.Income)]
    [InlineData("Fines", EntryKind.Income)]
    [InlineData("Rentals", EntryKind.Income)]
    [InlineData("OtherIncome", EntryKind.Income)]
    [InlineData("Staff", EntryKind.Expense)]
    [InlineData("Utilities", EntryKind.Expense)]
    [InlineData("Works", EntryKind.Expense)]
    [InlineData("OtherExpense", EntryKind.Expense)]
    public void The_category_says_whether_it_is_income_or_expense(string category, EntryKind kind)
    {
        Assert.Equal(kind, LedgerEntry.Create(Today, "x", category, 1, null, null, Staff, Today, Now).Value!.Kind);
    }

    [Fact]
    public void A_blank_supplier_is_kept_as_none()
    {
        Assert.Null(LedgerEntry.Create(Today, "x", "Staff", 1, "  ", null, Staff, Today, Now).Value!.Supplier);
    }

    [Fact]
    public void Invalid_entries_are_refused_with_the_reason()
    {
        static Sindico.Common.Results.Error? Of(DateOnly? date, string? description, string? category, long cents, string? supplier = null, Guid? receipt = null) =>
            LedgerEntry.Create(date, description, category, cents, supplier, receipt, Staff, Today, Now).Error;

        Assert.Equal(FinanceErrors.InvalidDate, Of(null, "x", "Staff", 1));
        Assert.Equal(FinanceErrors.InvalidDate, Of(new DateOnly(1999, 12, 31), "x", "Staff", 1));
        Assert.Null(Of(LedgerEntry.EarliestDate, "x", "Staff", 1));
        Assert.Equal(FinanceErrors.DateInFuture, Of(Today.AddDays(1), "x", "Staff", 1));
        Assert.Equal(FinanceErrors.DescriptionRequired, Of(Today, "  ", "Staff", 1));
        Assert.Equal(FinanceErrors.DescriptionRequired, Of(Today, null, "Staff", 1));
        Assert.Equal(FinanceErrors.DescriptionTooLong, Of(Today, new string('x', 161), "Staff", 1));
        Assert.Null(Of(Today, new string('x', 160), "Staff", 1));
        Assert.Equal(FinanceErrors.InvalidCategory, Of(Today, "x", "Party", 1));
        Assert.Equal(FinanceErrors.InvalidCategory, Of(Today, "x", "staff", 1));
        Assert.Equal(FinanceErrors.InvalidCategory, Of(Today, "x", "5", 1));
        Assert.Equal(FinanceErrors.InvalidCategory, Of(Today, "x", "10", 1));
        Assert.Equal(FinanceErrors.InvalidCategory, Of(Today, "x", "Fees,Staff", 1));
        Assert.Equal(FinanceErrors.InvalidCategory, Of(Today, "x", null, 1));
        Assert.Equal(FinanceErrors.InvalidAmount, Of(Today, "x", "Staff", 0));
        Assert.Equal(FinanceErrors.InvalidAmount, Of(Today, "x", "Staff", -5));
        Assert.Equal(FinanceErrors.AmountTooLarge, Of(Today, "x", "Staff", Money.MaxCents + 1));
        Assert.Null(Of(Today, "x", "Staff", Money.MaxCents));
        Assert.Equal(FinanceErrors.SupplierTooLong, Of(Today, "x", "Staff", 1, new string('x', 121)));
        Assert.Null(Of(Today, "x", "Staff", 1, new string('x', 120)));
        Assert.Equal(FinanceErrors.ReceiptOnlyForExpenses, Of(Today, "x", "Fees", 1, null, File));
    }

    [Fact]
    public void A_receipt_is_attached_once_and_only_to_a_live_expense()
    {
        var expense = Expense();
        var other = Guid.CreateVersion7();

        Assert.Null(expense.AttachReceipt(File));
        Assert.Equal(FinanceErrors.ReceiptAlreadyAttached, expense.AttachReceipt(other));
        Assert.Equal(File, expense.ReceiptFileId);
        Assert.Equal(FinanceErrors.ReceiptOnlyForExpenses, Income().AttachReceipt(File));

        var voided = Expense();
        voided.Void("Lançado em dobro", Staff, Now);
        Assert.Equal(FinanceErrors.AlreadyVoided, voided.AttachReceipt(File));
        Assert.Null(voided.ReceiptFileId);
    }

    [Fact]
    public void Cancelling_needs_a_reason_and_happens_once()
    {
        var e = Expense();
        var later = Now.AddHours(1);

        Assert.Equal(FinanceErrors.ReasonRequired, e.Void("  ", Staff, later));
        Assert.Equal(FinanceErrors.ReasonRequired, e.Void(null, Staff, later));
        Assert.Equal(FinanceErrors.ReasonTooLong, e.Void(new string('x', 501), Staff, later));
        Assert.False(e.IsVoided);
        Assert.Null(e.Void(" Lançado em dobro ", Staff, later));
        Assert.Equal((true, (DateTimeOffset?)later, (Guid?)Staff, "Lançado em dobro"), (e.IsVoided, e.VoidedAt, e.VoidedByUserId, e.VoidReason));
        Assert.Equal(FinanceErrors.AlreadyVoided, e.Void("De novo", Staff, later.AddHours(1)));
        Assert.Equal(later, e.VoidedAt);
    }

    [Fact]
    public void Month_totals_leave_cancelled_entries_out_and_count_receipts()
    {
        var cancelled = Expense(File, 99_999);
        cancelled.Void("Errado", Staff, Now);
        var cancelledIncome = Income(5);
        cancelledIncome.Void("Errado", Staff, Now);

        var totals = MonthTotals.Of([Income(), Income(50_000), Expense(File), Expense(), Expense(null, 5_000), cancelled, cancelledIncome]);

        Assert.Equal(new MonthTotals(1_250_000, 95_000, 3, 1), totals);
        Assert.Equal(1_155_000, totals.ResultCents);
        Assert.Equal(33, totals.ReceiptPercent);
    }

    [Fact]
    public void A_month_without_expenses_has_no_receipt_percent()
    {
        Assert.Null(MonthTotals.Of([Income()]).ReceiptPercent);
        Assert.Equal(new MonthTotals(0, 0, 0, 0), MonthTotals.Of([]));
        Assert.Equal(100, MonthTotals.Of([Expense(File)]).ReceiptPercent);
        Assert.Equal(0, MonthTotals.Of([Expense()]).ReceiptPercent);
        Assert.Equal(-45_000, MonthTotals.Of([Expense()]).ResultCents);
    }
}
