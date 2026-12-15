using Sindico.Finance;
using Sindico.Finance.Domain;
using Sindico.Finance.Infrastructure;
using Sindico.UnitTests.Support;

namespace Sindico.UnitTests.Finance;

public class StatementImportTests
{
    private static readonly DateOnly Today = new(2026, 12, 7);
    private static readonly DateTimeOffset Now = new(2026, 12, 7, 13, 0, 0, TimeSpan.Zero);
    private static readonly Guid Staff = Guid.CreateVersion7();
    private static readonly HashSet<string> Nothing = [];

    private static StatementLine Line(int day, string description, long cents, EntryKind kind = EntryKind.Expense, string? supplier = null, DateOnly? competence = null) =>
        new(new DateOnly(2026, 11, day), description, supplier, competence, kind, cents);

    private static ParsedStatement Statement(params StatementLine[] lines) => new(null, lines, 1_000, 200, 300, 400);

    private static ImportPlan Plan(ParsedStatement statement, IReadOnlySet<string>? known = null, string? account = "Residencial") =>
        ImportPlan.Of(statement, account, known ?? Nothing, Guid.CreateVersion7(), Staff, Today, Now);

    [Theory]
    [InlineData("  Energia   ELÉTRICA ", "energia eletrica")]
    [InlineData("Manutenção – Peças", "manutencao – pecas")]
    [InlineData(null, "")]
    public void Plain_text_has_no_accent_no_capital_and_single_spaces(string? written, string plain) =>
        Assert.Equal(plain, PlainText.Of(written));

    [Fact]
    public void Without_numbers_the_same_bill_of_two_months_reads_the_same() =>
        Assert.Equal(PlainText.WithoutNumbers("Energia elétrica 10/2026"), PlainText.WithoutNumbers("ENERGIA ELETRICA 11/2026 (2a via)".Replace("(2a via)", "")));

    [Theory]
    [InlineData(EntryKind.Expense, "Energia elétrica 11/2026", EntryCategory.Utilities)]
    [InlineData(EntryKind.Expense, "Manutenção mensal do elevador", EntryCategory.Maintenance)]
    [InlineData(EntryKind.Expense, "Folha de pagamento", EntryCategory.Staff)]
    [InlineData(EntryKind.Expense, "Limpeza das áreas comuns", EntryCategory.Cleaning)]
    [InlineData(EntryKind.Expense, "Seguro predial", EntryCategory.Insurance)]
    [InlineData(EntryKind.Expense, "Honorários da administradora", EntryCategory.Administration)]
    [InlineData(EntryKind.Expense, "Compra de segurolas", EntryCategory.OtherExpense)]
    [InlineData(EntryKind.Income, "Cotas condominiais 11/2026", EntryCategory.OtherIncome)]
    [InlineData(EntryKind.Income, "Taxa condominial 11/2026", EntryCategory.Fees)]
    [InlineData(EntryKind.Income, "Multa por atraso", EntryCategory.Fines)]
    [InlineData(EntryKind.Income, "Aluguel do salão", EntryCategory.Rentals)]
    [InlineData(EntryKind.Income, "Energia devolvida", EntryCategory.OtherIncome)]
    public void The_category_of_an_imported_line_is_guessed_from_whole_words_of_the_description(EntryKind kind, string description, EntryCategory category) =>
        Assert.Equal(category, CategoryGuess.Of(kind, description));

    [Fact]
    public void Every_valid_line_becomes_an_entry_of_the_account_with_its_month_of_reference()
    {
        var statement = Statement(
            Line(5, "Cotas condominiais", 9_845_000, EntryKind.Income),
            Line(6, " Energia elétrica 11/2026 ", 841_237, supplier: " CEEE ", competence: new DateOnly(2026, 11, 1)));

        var plan = Plan(statement);
        var energy = plan.Entries.Last();

        Assert.Equal((2, 0, 0), (plan.Count(ImportLineStatus.New), plan.Count(ImportLineStatus.Repeated), plan.Count(ImportLineStatus.Invalid)));
        Assert.Equal(("RESIDENCIAL", "Energia elétrica 11/2026", EntryCategory.Utilities, 841_237L, "CEEE"),
            (energy.Account, energy.Description, energy.Category, energy.AmountCents, energy.Supplier));
        Assert.Equal((new DateOnly(2026, 11, 6), (DateOnly?)new DateOnly(2026, 11, 1), Staff, Now), (energy.Date, energy.CompetenceMonth, energy.RecordedByUserId, energy.RecordedAt));
        Assert.NotNull(energy.ImportId);
        Assert.Equal(64, energy.ImportKey!.Length);
        Assert.Equal([1, 2], plan.Lines.Select(l => l.Number));
    }

    [Fact]
    public void Two_equal_lines_in_one_file_are_two_payments_and_both_are_kept()
    {
        var statement = Statement(Line(6, "Energia elétrica", 841_237), Line(6, "Energia elétrica", 841_237));

        var plan = Plan(statement);

        Assert.Equal(2, plan.Count(ImportLineStatus.New));
        Assert.Equal(2, plan.Entries.Select(e => e.ImportKey).Distinct().Count());
    }

    [Fact]
    public void A_line_already_imported_is_left_out_even_from_another_file_that_covers_the_same_days()
    {
        var first = Statement(Line(6, "Energia elétrica", 841_237), Line(6, "Energia elétrica", 841_237));
        var known = Plan(first).Entries.Select(e => e.ImportKey!).ToHashSet();
        var second = Statement(Line(6, "ENERGIA  eletrica", 841_237), Line(6, "Energia elétrica", 841_237), Line(20, "Limpeza", 430_000));

        var plan = Plan(second, known);

        Assert.Equal([ImportLineStatus.Repeated, ImportLineStatus.Repeated, ImportLineStatus.New], plan.Lines.Select(l => l.Status));
        Assert.Equal("Limpeza", Assert.Single(plan.Entries).Description);
    }

    [Fact]
    public void The_same_line_in_another_account_is_another_entry()
    {
        var statement = Statement(Line(6, "Energia elétrica", 841_237));
        var known = Plan(statement).Entries.Select(e => e.ImportKey!).ToHashSet();

        Assert.Equal(1, Plan(statement, known, account: "Comercial").Count(ImportLineStatus.New));
        Assert.Equal(1, Plan(statement, known, account: null).Count(ImportLineStatus.New));
        Assert.Equal(1, Plan(statement, known, account: " residencial ").Count(ImportLineStatus.Repeated));
    }

    [Fact]
    public void A_line_that_cannot_be_an_entry_is_left_out_with_the_reason()
    {
        var statement = Statement(
            Line(6, "", 100), Line(7, "Sem valor", 0), new StatementLine(Today.AddDays(1), "Amanhã", null, null, EntryKind.Expense, 100),
            Line(8, "Competência torta", 100, competence: new DateOnly(2026, 11, 2)),
            Line(9, "Competência antiga", 100, competence: new DateOnly(1999, 12, 1)), Line(10, "Boa", 100));

        var plan = Plan(statement);

        Assert.Equal(
            [FinanceErrors.DescriptionRequired, FinanceErrors.InvalidAmount, FinanceErrors.DateInFuture, FinanceErrors.InvalidCompetence, FinanceErrors.InvalidCompetence, null],
            plan.Lines.Select(l => l.Error));
        Assert.Equal((1, 5), (plan.Count(ImportLineStatus.New), plan.Count(ImportLineStatus.Invalid)));
        Assert.All(plan.Lines.Where(l => l.Status == ImportLineStatus.Invalid), l => Assert.Null(l.Entry));
    }

    [Fact]
    public void A_description_or_supplier_longer_than_an_entry_holds_is_cut_instead_of_refused()
    {
        var plan = Plan(Statement(Line(6, new string('a', 159) + " bcd", 100, supplier: new string('s', 200))));

        var entry = Assert.Single(plan.Entries);
        Assert.Equal((159, LedgerEntry.SupplierMaxLength), (entry.Description.Length, entry.Supplier!.Length));
    }

    [Fact]
    public void An_import_keeps_the_days_it_covers_the_new_entries_and_the_numbers_the_file_informs()
    {
        var statement = Statement(Line(20, "Limpeza", 430_000), Line(6, "Energia", 841_237), Line(7, "", 5));
        var plan = Plan(statement);
        var id = Guid.CreateVersion7();

        var import = StatementImport.Create(id, " residencial ", @"C:\extratos\novembro.xlsx", statement, plan, Staff, Now).Value!;

        Assert.Equal((id, "RESIDENCIAL", "novembro.xlsx", 2), (import.Id, import.Account, import.FileName, import.Entries));
        Assert.Equal((new DateOnly(2026, 11, 6), new DateOnly(2026, 11, 20)), (import.FirstDate, import.LastDate));
        Assert.Equal((1_000L, 200L, 300L, 400L), (import.ClosingBalanceCents, import.ReserveFundCents, import.EventsFundCents, import.DelinquencyCents));
        Assert.Equal((Staff, Now), (import.ImportedByUserId, import.ImportedAt));
    }

    [Fact]
    public void An_import_with_no_new_entry_or_with_an_impossible_account_is_refused()
    {
        var statement = Statement(Line(6, "Energia", 841_237));
        var plan = Plan(statement);
        var repeated = Plan(statement, plan.Entries.Select(e => e.ImportKey!).ToHashSet());

        Assert.Equal(FinanceErrors.NothingToImport, StatementImport.Create(Guid.NewGuid(), "Residencial", "a.xlsx", statement, repeated, Staff, Now).Error);
        Assert.Equal(FinanceErrors.UnknownAccount, StatementImport.Create(Guid.NewGuid(), new string('x', 21), "a.xlsx", statement, plan, Staff, Now).Error);
        Assert.Equal(StatementImport.FileNameMaxLength, StatementImport.Create(Guid.NewGuid(), null, new string('n', 300), statement, plan, Staff, Now).Value!.FileName.Length);
        Assert.Equal("", StatementImport.Create(Guid.NewGuid(), null, null, statement, plan, Staff, Now).Value!.FileName);
    }

    [Fact]
    public void The_position_of_an_account_takes_each_number_from_the_latest_statement_that_carries_it()
    {
        StatementImport Import(string account, int day, long? closing, long? reserve, long? events = null, long? late = null, int hour = 0)
        {
            var statement = new ParsedStatement(null, [Line(day, "x " + Guid.NewGuid(), 1)], closing, reserve, events, late);
            return StatementImport.Create(Guid.NewGuid(), account, "a.xlsx", statement, Plan(statement, account: account), Staff, Now.AddHours(hour)).Value!;
        }

        StatementImport[] imports =
        [
            Import("Residencial", 10, 500, 70, events: 9), Import("Residencial", 20, 800, null), Import("Residencial", 20, 900, null, hour: 1),
            Import("Residencial", 25, null, null), Import("Comercial", 28, 1, 2, 3, 4),
        ];

        var home = AccountPosition.Of("RESIDENCIAL", imports);
        var general = AccountPosition.Of("", imports);

        Assert.Equal(new AccountPosition("RESIDENCIAL", 900, new DateOnly(2026, 11, 20), 70, 9, null), home);
        Assert.Equal(new AccountPosition("", null, null, null, null, null), general);
    }

    [Fact]
    public void The_invented_statement_is_read_with_its_lines_its_account_and_its_numbers()
    {
        foreach (var shared in new[] { false, true })
        {
            var statement = StatementReaders.Read(StatementSheet.November(shared: shared))!;

            Assert.Equal("Residencial", statement.Account);
            Assert.Equal(7, statement.Lines.Count);
            Assert.Equal(new StatementLine(new DateOnly(2026, 11, 5), "Cotas condominiais 11/2026", null, new DateOnly(2026, 11, 1), EntryKind.Income, 9_845_000), statement.Lines[0]);
            Assert.Equal(new StatementLine(new DateOnly(2026, 11, 12), "Água e esgoto 10/2026", "Corsan", new DateOnly(2026, 10, 1), EntryKind.Expense, 612_090), statement.Lines[3]);
            Assert.Equal((15_234_018L, 8_790_000L, 1_245_000L, 987_654L),
                (statement.ClosingBalanceCents, statement.ReserveFundCents, statement.EventsFundCents, statement.DelinquencyCents));
        }
    }

    [Fact]
    public void A_statement_with_one_signed_amount_column_and_dates_as_text_is_read_too()
    {
        var file = StatementSheet.Workbook(
        [
            ["Conta", "Geral"],
            ["Valor", "Descrição", "Data", "Favorecido", "Referência"],
            ["-1.234,56", "Seguro predial", "05/11/2026", "Seguradora Sul", "2026-11"],
            ["R$ 2.000,00", "Aluguel do salão", "2026-11-06", null, new DateOnly(2026, 11, 15)],
            [-10.5, "Tarifa", "7/11/2026", null, "sem mês"],
            ["(30,00)", "Estorno", "08/11/2026"],
            ["abc", "Sem valor", "09/11/2026"],
            ["Saldo atual", null, "R$ -150,25"],
            ["Total de inadimplência", "12.5"],
        ]);

        var statement = StatementReaders.Read(file)!;

        Assert.Equal("Geral", statement.Account);
        Assert.Equal(
        [
            new StatementLine(new DateOnly(2026, 11, 5), "Seguro predial", "Seguradora Sul", new DateOnly(2026, 11, 1), EntryKind.Expense, 123_456),
            new StatementLine(new DateOnly(2026, 11, 6), "Aluguel do salão", null, new DateOnly(2026, 11, 1), EntryKind.Income, 200_000),
            new StatementLine(new DateOnly(2026, 11, 7), "Tarifa", null, null, EntryKind.Expense, 1_050),
            new StatementLine(new DateOnly(2026, 11, 8), "Estorno", null, null, EntryKind.Expense, 3_000),
            new StatementLine(new DateOnly(2026, 11, 9), "Sem valor", null, null, EntryKind.Expense, 0),
        ], statement.Lines);
        Assert.Equal((-15_025L, null, null, 1_250L), (statement.ClosingBalanceCents, statement.ReserveFundCents, statement.EventsFundCents, statement.DelinquencyCents));
    }

    [Fact]
    public void A_file_that_is_not_a_statement_is_not_read()
    {
        var noTitles = StatementSheet.Workbook([["Qualquer", "coisa"], [1, 2]]);
        var noAmount = StatementSheet.Workbook([["Data", "Histórico", "Crédito"], [new DateOnly(2026, 11, 5), "x", 1]]);
        using var noSheet = new MemoryStream();
        using (var zip = new System.IO.Compression.ZipArchive(noSheet, System.IO.Compression.ZipArchiveMode.Create, leaveOpen: true))
            zip.CreateEntry("leia-me.txt");

        Assert.Null(StatementReaders.Read("%PDF-1.7 not a workbook"u8.ToArray()));
        Assert.Null(StatementReaders.Read([]));
        Assert.Null(StatementReaders.Read(noSheet.ToArray()));
        Assert.Null(StatementReaders.Read(noTitles));
        Assert.Null(StatementReaders.Read(noAmount));
    }

    [Fact]
    public void A_sheet_with_more_rows_than_the_limit_is_refused_instead_of_read()
    {
        var rows = Enumerable.Repeat<object?[]>([1], Xlsx.MaxRows + 1);

        using var stream = new MemoryStream(StatementSheet.Workbook(rows));

        Assert.Null(Xlsx.Rows(stream));
    }

    [Theory]
    [InlineData("1.234,56", 123_456L)]
    [InlineData("1234.5", 123_450L)]
    [InlineData("R$ 0,05", 5L)]
    [InlineData("10,00-", -1_000L)]
    [InlineData("", null)]
    [InlineData("doze", null)]
    [InlineData("99999999999,00", null)]
    public void An_amount_written_as_text_is_read_in_the_Brazilian_form(string text, long? cents) =>
        Assert.Equal(cents, SheetStatementReader.CentsOf(new SheetCell(text, null)));

    [Fact]
    public void A_number_too_large_or_a_serial_that_is_no_date_is_not_read()
    {
        Assert.Null(SheetStatementReader.CentsOf(new SheetCell("1e30", 1e30)));
        Assert.Equal(1_005, SheetStatementReader.CentsOf(new SheetCell("10.045", 10.045)));
        Assert.Equal(1_005, SheetStatementReader.CentsOf(new SheetCell("10.045", 10.044999999999998)));
        Assert.Null(SheetStatementReader.DateOf(new SheetCell("0", 0)));
        Assert.Null(SheetStatementReader.DateOf(new SheetCell("9999999", 9_999_999)));
        Assert.Equal(new DateOnly(2026, 11, 5), SheetStatementReader.DateOf(new SheetCell("46331.75", 46331.75)));
        Assert.Null(SheetStatementReader.MonthOf(new SheetCell("novembro", null)));
    }
}
