using Sindico.Finance.Domain;
using Sindico.Finance.Infrastructure;
using Sindico.UnitTests.Support;

namespace Sindico.UnitTests.Finance;

public class AdministratorReadersTests
{
    private static readonly DateOnly Today = new(2027, 3, 1);
    private static readonly DateTimeOffset Now = new(2027, 3, 1, 13, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly November = new(2026, 11, 1);

    private static ParsedStatement Read(byte[] file) => StatementReaders.Read(file)!;

    [Theory]
    [InlineData("ENERGIA ELETRICA NR. DOC: 555 10/2026 LUZ DO VALE", 2026, 10)]
    [InlineData("CONDOMINIO AP 101 (RES)-06/2026", 2026, 6)]
    [InlineData("RECEBIDO ALUGUEL SALAO DE FESTAS - COMP. OUT/26", 2026, 10)]
    [InlineData("JARDIM - MANUTENÇÃO NF.: 77 Nov/2026 FORNECEDOR", 2026, 11)]
    [InlineData("MOTOBOY NR. DOC: 27 11/2026 - 23/10/2026 - CONVOCACAO", 2026, 11)]
    public void The_month_a_line_refers_to_is_read_from_its_description(string description, int year, int month) =>
        Assert.Equal(new DateOnly(year, month, 1), StatementText.CompetenceOf(description));

    [Theory]
    [InlineData("ISSQN - RETIDO NR. DOC: 77 V:05/11/2026 FORNECEDOR")]
    [InlineData("MOTOBOY - 4/9/2026 - Docs venc 09")]
    [InlineData("LIMPEZA - MATERIAL NF.: 91 ATD-1102 FORNECEDOR")]
    [InlineData("TAXA 13/2026")]
    [InlineData(null)]
    public void A_full_date_or_no_month_gives_no_month_of_reference(string? description) =>
        Assert.Null(StatementText.CompetenceOf(description));

    [Theory]
    [InlineData("CONDOMINIO AP 104 (RES)-11/2026", "AP 104")]
    [InlineData("MULTA/CORR ACORDO ap 12b (RES)", "AP 12B")]
    [InlineData("CONDOMINIO LOJA 3 (COM)-11/2026", "LOJA 3")]
    [InlineData("RECEBIDO LAVANDERIA - COMP. OUT/26", null)]
    [InlineData("SAPATARIA 12", null)]
    public void The_unit_that_paid_is_read_from_the_description(string description, string? unit) =>
        Assert.Equal(unit, StatementText.UnitOf(description));

    [Fact]
    public void The_heading_of_a_line_is_the_longest_one_its_description_starts_with()
    {
        string[] headings = ["MANUTENCAO", "MANUTENCAO GERAL - MATERIAL", "GÁS - COMPRA"];

        Assert.Equal("MANUTENCAO GERAL - MATERIAL", StatementText.BillOf("Manutenção  geral - material NF.: 22", headings));
        Assert.Equal("MANUTENCAO", StatementText.BillOf("MANUTENCAO", headings));
        Assert.Null(StatementText.BillOf("MANUTENCAOX 1", headings));
        Assert.Null(StatementText.BillOf("COMPRA DE GÁS", headings));
    }

    [Fact]
    public void The_workbook_of_the_panel_gives_the_account_the_month_the_lines_and_what_the_file_informs()
    {
        var statement = Read(AdministratorFiles.Panel(November, 16_700.00m, AdministratorFiles.November, late: 980.10m));

        Assert.Equal(("EDIFÍCIO EXEMPLO - RESIDENCIAL (JARDIM DAS", StatementBook.CurrentAccount, November), (statement.Account, statement.Book, statement.Month));
        Assert.Equal(14, statement.Lines.Count);
        Assert.Equal((1_670_000L, 744_640L, 98_010L), (statement.OpeningBalanceCents, statement.ClosingBalanceCents, statement.DelinquencyCents));
        Assert.Equal((319_640L, 1_245_000L), (statement.DeclaredIncomeCents, statement.DeclaredExpenseCents));
        Assert.True(statement.AddsUp());
        Assert.Null(statement.ReserveFundCents);
        Assert.DoesNotContain(statement.Lines, l => l.Description.Contains("SALDO", StringComparison.Ordinal) || l.Description == "TOTAL");
    }

    [Fact]
    public void A_payment_of_a_unit_carries_the_unit_the_heading_and_the_month_it_refers_to()
    {
        var statement = Read(AdministratorFiles.Panel(November, 16_700.00m, AdministratorFiles.November));

        var late = Assert.Single(statement.Lines, l => l.Description == "MULTA AP 103 (RES)-10/2026");
        var energy = statement.Lines.First(l => l.Bill == "ENERGIA ELETRICA");
        var rent = Assert.Single(statement.Lines, l => l.Bill == "RECEBIDO");

        Assert.Equal((EntryKind.Income, 1_640L, "AP 103", "MULTA", new DateOnly(2026, 10, 1)), (late.Kind, late.AmountCents, late.Unit, late.Bill, late.CompetenceMonth));
        Assert.Equal((EntryKind.Expense, 435_000L, null, November, new DateOnly(2026, 11, 6)), (energy.Kind, energy.AmountCents, energy.Unit, energy.CompetenceMonth, energy.Date));
        Assert.Equal((null, new DateOnly(2026, 10, 1)), (rent.Unit, rent.CompetenceMonth));
        Assert.Equal(7, statement.Lines.Count(l => l.Unit is not null));
    }

    [Fact]
    public void The_name_of_who_exported_the_workbook_is_never_read()
    {
        var statement = Read(AdministratorFiles.Panel(November, 0, AdministratorFiles.November));

        Assert.DoesNotContain("INVENTADA", statement.Account, StringComparison.Ordinal);
        Assert.DoesNotContain(statement.Lines, l => l.Description.Contains("INVENTADA", StringComparison.Ordinal) || l.Supplier is not null);
    }

    [Theory]
    [InlineData("FUNDO DE RESERVA")]
    [InlineData("FUNDO RESERVA")]
    public void The_reserve_fund_is_recognised_under_both_names_the_administrator_uses(string name)
    {
        var statement = Read(AdministratorFiles.Panel(November, 8_000.00m, AdministratorFiles.Fund, name));

        Assert.Equal(StatementBook.ReserveFund, statement.Book);
    }

    [Fact]
    public void Of_the_statement_of_the_reserve_fund_only_the_balance_is_kept()
    {
        var statement = Read(AdministratorFiles.Panel(November, 8_000.00m, AdministratorFiles.Fund, "FUNDO DE RESERVA", late: 50m));
        var id = Guid.NewGuid();
        var plan = ImportPlan.Of(statement, "Residencial", new HashSet<string>(), id, Guid.NewGuid(), Today, Now);

        var import = StatementImport.Create(id, "Residencial", "fundo.xlsx", statement, plan, Guid.NewGuid(), Now);

        Assert.Equal((StatementBook.ReserveFund, 810_875L, null, null, 800_000L),
            (statement.Book, statement.ReserveFundCents, statement.ClosingBalanceCents, statement.DelinquencyCents, statement.OpeningBalanceCents));
        Assert.Equal(5, statement.Lines.Count);
        Assert.Empty(plan.Lines);
        Assert.True(import.IsSuccess);
        Assert.Equal((0, 810_875L, null, new DateOnly(2026, 11, 30)), (import.Value!.Entries, import.Value.ReserveFundCents, import.Value.ClosingBalanceCents, import.Value.LastDate));
    }

    [Fact]
    public void A_book_the_application_does_not_keep_is_told_apart()
    {
        var statement = Read(AdministratorFiles.Panel(November, 100m, AdministratorFiles.Fund, "FUNDO ENXOVAL"));

        Assert.Equal(StatementBook.Other, statement.Book);
        Assert.Equal((null, null), (statement.ClosingBalanceCents, statement.ReserveFundCents));
    }

    [Fact]
    public void Lines_that_do_not_add_up_to_the_totals_of_the_file_are_noticed()
    {
        var statement = Read(AdministratorFiles.Panel(November, 0, AdministratorFiles.November, declaredDebit: 12_450.01m));

        Assert.False(statement.AddsUp());
        Assert.True((statement with { DeclaredExpenseCents = null }).AddsUp());
        Assert.False((statement with { DeclaredExpenseCents = null, DeclaredIncomeCents = 1 }).AddsUp());
    }

    [Fact]
    public void A_negative_balance_in_the_workbook_comes_from_the_debit_column()
    {
        var statement = Read(AdministratorFiles.Panel(November, -500.00m, [new(5, "TARIFA", "BANCARIA", Debit: 20.00m)]));

        Assert.Equal((-50_000L, -52_000L), (statement.OpeningBalanceCents, statement.ClosingBalanceCents));
    }

    [Fact]
    public void A_workbook_without_the_sheets_of_the_panel_is_left_to_the_other_readers()
    {
        var other = AdministratorFiles.Workbook([("Lançamentos", [["Data", "Descrição", "Débito", "Crédito"]])]);

        Assert.Null(new PanelSheetReader().Read(new MemoryStream(other)));
        Assert.Null(new PanelSheetReader().Read(new MemoryStream(StatementSheet.November())));
        Assert.Null(new PanelSheetReader().Read(new MemoryStream([1, 2, 3])));
        Assert.NotNull(StatementReaders.Read(StatementSheet.November()));
    }

    [Fact]
    public void The_closed_statement_in_pdf_gives_the_account_the_month_the_lines_and_the_balances()
    {
        var statement = Read(AdministratorFiles.Balance("EDIFÍCIO EXEMPLO (JARDIM DAS ACÁCIAS)", new(2026, 1, 1), -4_230.00m, AdministratorFiles.GeneralJanuary, open: 320.50m, breakAfter: 4));

        Assert.Equal(("EDIFÍCIO EXEMPLO (JARDIM DAS ACÁCIAS)", StatementBook.CurrentAccount, new DateOnly(2026, 1, 1)), (statement.Account, statement.Book, statement.Month));
        Assert.Equal(6, statement.Lines.Count);
        Assert.Equal((1_927_040L, 61_240L), (statement.DeclaredExpenseCents, statement.DeclaredIncomeCents));
        Assert.True(statement.AddsUp());
        Assert.Equal((-423_000L, -2_288_800L, 32_050L), (statement.OpeningBalanceCents, statement.ClosingBalanceCents, statement.DelinquencyCents));
        Assert.DoesNotContain(statement.Lines, l => l.Description.Contains("INVENTADA DE", StringComparison.Ordinal) || l.Description.Contains("ASSESSOR", StringComparison.Ordinal));
    }

    [Fact]
    public void In_the_pdf_a_long_description_wraps_and_the_balance_says_whether_money_came_in_or_went_out()
    {
        var statement = Read(AdministratorFiles.Balance("EDIFÍCIO EXEMPLO", new(2026, 1, 1), -4_230.00m, AdministratorFiles.GeneralJanuary, breakAfter: 2));

        var notary = statement.Lines[0];
        var credit = Assert.Single(statement.Lines, l => l.Kind == EntryKind.Income);
        var manager = statement.Lines[4];

        Assert.Equal(("DESPESAS DE CARTÓRIO NR. DOC: 0001999 REGISTRO DA ATA DA ASSEMBLEIA CARTORIO INVENTADO DE NOTAS", new DateOnly(2026, 1, 12), 20_840L, "DESPESAS DE CARTÓRIO"),
            (notary.Description, notary.Date, notary.AmountCents, notary.Bill));
        Assert.Equal(("CREDITO DE IMPOSTOS RETIDOS NF 01/2026", 61_240L, "CREDITO DE IMPOSTOS RETIDOS", new DateOnly(2026, 1, 1)),
            (credit.Description, credit.AmountCents, credit.Bill, credit.CompetenceMonth));
        Assert.Equal(("SINDICO PROFISSIONAL", EntryKind.Expense, 600_000L), (manager.Bill, manager.Kind, manager.AmountCents));
    }

    [Fact]
    public void A_pdf_without_the_line_of_the_month_before_starts_from_zero()
    {
        var statement = Read(AdministratorFiles.Balance("EDIFÍCIO EXEMPLO", new(2025, 12, 1), null, AdministratorFiles.GeneralDecember));

        Assert.Equal((null, -423_000L, 3, 0L), (statement.OpeningBalanceCents, statement.ClosingBalanceCents, statement.Lines.Count, statement.DelinquencyCents));
        Assert.All(statement.Lines, l => Assert.Equal(EntryKind.Expense, l.Kind));
        Assert.Equal("REMESSA ENVIO DE CRED EM CONTA REFERENTE A 2 PAGAMENTOS", statement.Lines[2].Description);
    }

    [Fact]
    public void A_pdf_that_is_not_a_statement_or_a_file_that_is_not_a_pdf_is_not_read()
    {
        var letter = AdministratorFiles.Pdf([[(50, 700, "Prezados condôminos,"), (50, 680, "segue a convocação da assembleia de 12/01/26.")]]);

        Assert.Null(StatementReaders.Read(letter));
        Assert.Null(StatementReaders.Read("%PDF-1.4 not really"u8.ToArray()));
        Assert.Null(new BalanceSheetPdfReader().Read(new MemoryStream(StatementSheet.November())));
        Assert.Null(new BalanceSheetPdfReader().Read(new MemoryStream([1, 2])));
    }

    [Fact]
    public void An_imported_entry_keeps_the_heading_and_the_unit_of_its_line()
    {
        var line = new StatementLine(new(2026, 11, 3), "CONDOMINIO AP 101 (RES)-11/2026", null, November, EntryKind.Income, 50_000, " CONDOMINIO ", "AP 101");
        var plain = line with { Bill = " ", Unit = null };
        var long_ = line with { Bill = new string('B', 90), Unit = new string('9', 30) };

        LedgerEntry Entry(StatementLine l) => LedgerEntry.Imported(l, null, Guid.NewGuid(), "k", Guid.NewGuid(), Today, Now).Value!;

        Assert.Equal(("CONDOMINIO", "AP 101"), (Entry(line).Bill, Entry(line).Unit));
        Assert.Equal((null, null), (Entry(plain).Bill, Entry(plain).Unit));
        Assert.Equal((LedgerEntry.BillMaxLength, LedgerEntry.UnitMaxLength), (Entry(long_).Bill!.Length, Entry(long_).Unit!.Length));
    }
}
