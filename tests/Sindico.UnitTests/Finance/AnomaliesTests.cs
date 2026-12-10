using Sindico.Finance;
using Sindico.Finance.Domain;

namespace Sindico.UnitTests.Finance;

public class AnomaliesTests
{
    private static readonly DateOnly Today = new(2026, 12, 7);
    private static readonly DateTimeOffset Now = new(2026, 12, 7, 13, 0, 0, TimeSpan.Zero);
    private static readonly Guid Staff = Guid.CreateVersion7();
    private static readonly DateOnly November = new(2026, 11, 1);

    private static LedgerEntry Entry(
        int month, int day, string description, long cents, string? supplier = null, string? account = null, int? competence = null,
        EntryKind kind = EntryKind.Expense)
    {
        var line = new StatementLine(new DateOnly(2026, month, day), description, supplier, competence is { } m ? new DateOnly(2026, m, 1) : null, kind, cents);
        return LedgerEntry.Imported(line, account, Guid.NewGuid(), Guid.NewGuid().ToString("N"), Staff, Today, Now).Value!;
    }

    private static LedgerEntry Filed(int month, int day, string heading, string rest, long cents) =>
        LedgerEntry.Imported(
            new StatementLine(new DateOnly(2026, month, day), heading + " " + rest, null, null, EntryKind.Expense, cents, heading), null,
            Guid.NewGuid(), Guid.NewGuid().ToString("N"), Staff, Today, Now).Value!;

    [Fact]
    public void With_the_heading_of_the_administrator_the_same_bill_is_compared_whatever_else_its_description_says()
    {
        var high = Filed(11, 27, "ENERGIA ELETRICA", "NR. DOC: 2 11/2026 LUZ DO VALE", 910_000);
        LedgerEntry[] entries = [Filed(10, 22, "ENERGIA ELETRICA", "NR. DOC: 1 aviso de corte 10/2026", 420_000), high, Filed(11, 5, "JARDIM - MANUTENÇÃO", "NF.: 12", 150_000)];

        var finding = Assert.Single(Anomalies.Of(November, entries));

        Assert.Equal((FindingKind.AboveAverage, 910_000L, (long?)420_000), (finding.Kind, finding.AmountCents, finding.ReferenceCents));
        Assert.Equal("energia eletrica", Anomalies.BillOf(high));
        Assert.Equal("agua e esgoto", Anomalies.BillOf(Entry(11, 6, "Água e esgoto 11/2026", 1)));
    }

    [Fact]
    public void Two_payments_under_the_same_heading_with_the_same_amount_are_a_duplicate_and_with_different_amounts_are_not()
    {
        LedgerEntry[] same = [Filed(11, 30, "MOTOBOY", "NR. DOC: 81 convocação", 5_500), Filed(11, 30, "MOTOBOY", "NR. DOC: 82 boletos", 5_500)];
        LedgerEntry[] different = [Filed(11, 13, "GÁS - COMPRA", "NF.: 1", 210_000), Filed(11, 13, "GÁS - COMPRA", "NF.: 2", 330_000)];

        Assert.Single(Anomalies.Duplicates(same));
        Assert.Empty(Anomalies.Duplicates(different));
    }

    [Fact]
    public void A_purchase_the_administrator_already_files_as_material_is_not_a_part_hidden_in_a_maintenance_bill()
    {
        LedgerEntry[] entries =
        [
            Filed(11, 18, "MANUTENCAO GERAL - MATERIAL", "NF.: 31 FERRAGENS", 21_000),
            Filed(11, 10, "PORTÃO - MANUTENÇÃO", "NF.: 45 Troca do motor com motor incluso", 52_000),
        ];

        var finding = Assert.Single(Anomalies.PartsInMaintenance(entries));

        Assert.Equal([entries[1].Id], finding.EntryIds);
    }

    private static LedgerEntry Voided(LedgerEntry entry)
    {
        entry.Void("Lançado em dobro", Staff, Now);
        return entry;
    }

    [Theory]
    [InlineData(100_000, 100_000, true)]
    [InlineData(100_000, 99_000, true)]
    [InlineData(100_000, 98_999, false)]
    [InlineData(1, 2, false)]
    public void Two_amounts_are_the_same_payment_when_they_differ_by_at_most_one_percent(long a, long b, bool near)
    {
        Assert.Equal(near, Anomalies.Near(a, b));
        Assert.Equal(near, Anomalies.Near(b, a));
    }

    [Fact]
    public void The_same_bill_paid_twice_in_the_month_is_one_finding_with_both_entries()
    {
        var (first, second) = (Entry(11, 6, "Energia elétrica 11/2026", 841_237), Entry(11, 18, "ENERGIA  eletrica 11/2026", 841_237));
        LedgerEntry[] entries = [first, second, Entry(11, 20, "Limpeza", 430_000), Entry(10, 6, "Energia elétrica 11/2026", 841_237)];

        var finding = Assert.Single(Anomalies.Duplicates([.. entries.Where(e => e.Date.Month == 11)]));

        Assert.Equal((FindingKind.Duplicate, "", 841_237L), (finding.Kind, finding.Account, finding.AmountCents));
        Assert.Equal(new[] { first.Id, second.Id }.Order(), finding.EntryIds.Order());
    }

    [Fact]
    public void Payments_to_the_same_supplier_with_a_very_close_amount_are_a_duplicate_whatever_the_description()
    {
        LedgerEntry[] entries =
        [
            Entry(11, 6, "Nota 1041", 100_000, "Elevadores  ATLÂNTIDA"), Entry(11, 9, "Nota 1055", 99_500, "elevadores atlântida"),
            Entry(11, 12, "Nota 1060", 99_900, "Elevadores Atlântida"), Entry(11, 15, "Nota 1070", 50_000, "Elevadores Atlântida"),
        ];

        var finding = Assert.Single(Anomalies.Duplicates(entries));

        Assert.Equal((3, 100_000L), (finding.EntryIds.Count, finding.AmountCents));
    }

    [Fact]
    public void Equal_payments_are_not_a_duplicate_across_accounts_for_income_or_when_one_was_cancelled()
    {
        LedgerEntry[] entries =
        [
            Entry(11, 6, "Energia", 841_237, account: "Residencial"), Entry(11, 6, "Energia", 841_237, account: "Comercial"),
            Entry(11, 5, "Cotas", 100, kind: EntryKind.Income), Entry(11, 5, "Cotas", 100, kind: EntryKind.Income),
            Entry(11, 7, "Água", 500), Voided(Entry(11, 7, "Água", 500)),
            Entry(11, 8, "Jardim", 300), Entry(11, 9, "Jardim", 900),
            Entry(11, 10, "Portão", 700, "Serralheria Sul"), Entry(11, 11, "Câmera", 700),
        ];

        Assert.Empty(Anomalies.Of(November, entries));
    }

    [Fact]
    public void An_expense_far_above_the_average_of_the_earlier_months_is_pointed_out_with_the_average()
    {
        var high = Entry(11, 6, "Água e esgoto 11/2026", 900_000, account: "Residencial");
        LedgerEntry[] entries =
        [
            Entry(8, 6, "Água e esgoto 08/2026", 400_000, account: "Residencial"), Entry(9, 6, "Água e esgoto 09/2026", 500_000, account: "Residencial"),
            Entry(10, 6, "Água e esgoto 10/2026", 300_000, account: "Residencial"), Entry(10, 20, "Água e esgoto 10/2026", 300_000, account: "Residencial"),
            Entry(10, 6, "Água e esgoto 10/2026", 9_000_000, account: "Comercial"), high,
            Entry(11, 20, "Limpeza", 430_000, account: "Residencial"), Entry(10, 20, "Limpeza", 430_000, account: "Residencial"), Entry(9, 20, "Limpeza", 430_000, account: "Residencial"),
        ];

        var finding = Assert.Single(Anomalies.Of(November, entries));

        Assert.Equal((FindingKind.AboveAverage, "RESIDENCIAL", 900_000L, (long?)500_000), (finding.Kind, finding.Account, finding.AmountCents, finding.ReferenceCents));
        Assert.Equal([high.Id], finding.EntryIds);
    }

    [Fact]
    public void An_expense_is_not_above_the_average_without_history_under_the_limit_or_for_a_small_difference()
    {
        LedgerEntry[] oneMonth = [Entry(10, 6, "Água", 100_000), Entry(11, 6, "Água", 900_000)];
        LedgerEntry[] noMonth = [Entry(11, 6, "Água", 900_000), Entry(10, 6, "Luz", 100_000)];
        LedgerEntry[] underLimit = [Entry(9, 6, "Água", 100_000), Entry(10, 6, "Água", 100_000), Entry(11, 6, "Água", 149_999)];
        LedgerEntry[] atLimit = [Entry(9, 6, "Água", 100_000), Entry(10, 6, "Água", 100_000), Entry(11, 6, "Água", 150_000)];
        LedgerEntry[] small = [Entry(9, 6, "Chaves", 1_000), Entry(10, 6, "Chaves", 1_000), Entry(11, 6, "Chaves", 10_999)];
        LedgerEntry[] smallAtLimit = [Entry(9, 6, "Chaves", 1_000), Entry(10, 6, "Chaves", 1_000), Entry(11, 6, "Chaves", 11_000)];
        LedgerEntry[] tooOld = [Entry(3, 6, "Água", 100_000), Entry(4, 6, "Água", 100_000), Entry(11, 6, "Água", 900_000)];
        LedgerEntry[] onlyNumbers = [Entry(9, 6, "1041", 100_000), Entry(10, 6, "1055", 100_000), Entry(11, 6, "1060", 900_000)];

        Assert.Single(Anomalies.Of(November, oneMonth));
        Assert.Empty(Anomalies.Of(November, noMonth));
        Assert.Empty(Anomalies.Of(November, underLimit));
        Assert.Single(Anomalies.Of(November, atLimit));
        Assert.Empty(Anomalies.Of(November, small));
        Assert.Single(Anomalies.Of(November, smallAtLimit));
        Assert.Empty(Anomalies.Of(November, tooOld));
        Assert.Empty(Anomalies.Of(November, onlyNumbers));
    }

    [Theory]
    [InlineData("Manutenção do elevador e troca de peça do freio", true)]
    [InlineData("Manutenção do elevador com PEÇAS", true)]
    [InlineData("Reparo do portão - material: R$ 300", true)]
    [InlineData("Conserto da bomba, substituição do rolamento", true)]
    [InlineData("Manutenção mensal do elevador", false)]
    [InlineData("Manutenção do espaço de festas", false)]
    public void A_maintenance_bill_that_mentions_a_part_or_material_is_pointed_out(string description, bool pointed)
    {
        var findings = Anomalies.Of(November, [Entry(11, 9, description, 398_000)]);

        Assert.Equal(pointed, findings.Any(f => f.Kind == FindingKind.PartsInMaintenance));
    }

    [Fact]
    public void A_part_bought_outside_a_maintenance_bill_is_not_pointed_out()
    {
        var bought = Entry(11, 9, "Compra de material para a festa", 398_000);

        Assert.Equal(EntryCategory.OtherExpense, bought.Category);
        Assert.Empty(Anomalies.Of(November, [bought]));
    }

    [Fact]
    public void An_expense_recorded_in_a_month_other_than_the_one_it_refers_to_is_pointed_out_with_that_month()
    {
        var late = Entry(11, 12, "Água e esgoto 10/2026", 612_090, competence: 10);
        LedgerEntry[] entries = [late, Entry(11, 13, "Luz", 100, competence: 11), Entry(11, 14, "Gás", 100), Entry(11, 5, "Cotas 10/2026", 100, competence: 10, kind: EntryKind.Income)];

        var finding = Assert.Single(Anomalies.Of(November, entries));

        Assert.Equal((FindingKind.OutOfCompetence, 612_090L, (DateOnly?)new DateOnly(2026, 10, 1)), (finding.Kind, finding.AmountCents, finding.CompetenceMonth));
        Assert.Equal([late.Id], finding.EntryIds);
    }

    [Fact]
    public void The_key_of_a_finding_depends_only_on_its_kind_and_its_entries()
    {
        var (a, b) = (Guid.NewGuid(), Guid.NewGuid());

        var key = new Finding(FindingKind.Duplicate, "", [a, b], 100).Key;

        Assert.Equal(key, new Finding(FindingKind.Duplicate, "X", [b, a], 999, 5).Key);
        Assert.NotEqual(key, new Finding(FindingKind.AboveAverage, "", [a, b], 100).Key);
        Assert.NotEqual(key, new Finding(FindingKind.Duplicate, "", [a], 100).Key);
        Assert.Equal(FindingReview.KeyLength, key.Length);
    }

    [Fact]
    public void A_review_says_right_or_problem_with_a_note_and_can_be_changed()
    {
        var finding = new Finding(FindingKind.Duplicate, "", [Guid.NewGuid()], 100);

        var review = FindingReview.Create(finding, "Problem", "  Cobrado em dobro; pedi estorno.  ", Staff, Now).Value!;
        var later = Now.AddDays(1);
        var changed = review.Change("Cleared", null, Guid.Empty, later);

        Assert.Null(changed);
        Assert.Equal((finding.Key, FindingVerdict.Cleared, "", Guid.Empty, later), (review.FindingKey, review.Verdict, review.Note, review.ReviewedByUserId, review.ReviewedAt));
        Assert.Equal("Cobrado em dobro; pedi estorno.", FindingReview.Create(finding, "Problem", "  Cobrado em dobro; pedi estorno.  ", Staff, Now).Value!.Note);
    }

    [Fact]
    public void A_review_without_a_known_verdict_or_with_a_note_too_long_is_refused_and_changes_nothing()
    {
        var finding = new Finding(FindingKind.Duplicate, "", [Guid.NewGuid()], 100);
        var review = FindingReview.Create(finding, "Cleared", "ok", Staff, Now).Value!;

        Assert.Equal(FinanceErrors.InvalidVerdict, FindingReview.Create(finding, "1", null, Staff, Now).Error);
        Assert.Equal(FinanceErrors.InvalidVerdict, review.Change(null, "x", Staff, Now.AddDays(1)));
        Assert.Equal(FinanceErrors.NoteTooLong, review.Change("Problem", new string('n', FindingReview.NoteMaxLength + 1), Staff, Now.AddDays(1)));
        Assert.Null(review.Change("Problem", new string('n', FindingReview.NoteMaxLength), Staff, Now));
        Assert.Equal((FindingVerdict.Problem, Now), (review.Verdict, review.ReviewedAt));
    }
}
