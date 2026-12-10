using Sindico.Finance.Domain;
using Sindico.Finance.Infrastructure;
using Sindico.UnitTests.Support;

namespace Sindico.UnitTests.Finance;

/// <summary>
///     Keeps the invented statements of <c>docs/exemplos-extrato</c> readable: they are what a demonstration imports.
/// </summary>
/// <remarks>
///     The files are written from <see cref="AdministratorFiles.Samples" />. To write them again after changing the
///     samples, run the tests with the variable <c>SINDICO_WRITE_SAMPLES</c> set to <c>1</c>.
/// </remarks>
public class SampleStatementsTests
{
    private static readonly DateOnly Today = new(2027, 3, 1);
    private static readonly DateTimeOffset Now = new(2027, 3, 1, 13, 0, 0, TimeSpan.Zero);

    private static string Folder()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Sindico.slnx"))) dir = dir.Parent;
        return Path.Combine(dir!.FullName, "docs", "exemplos-extrato");
    }

    private static ParsedStatement Read(string name) => StatementReaders.Read(File.ReadAllBytes(Path.Combine(Folder(), name)))!;

    private static List<LedgerEntry> Import(string account, params string[] files)
    {
        var entries = new List<LedgerEntry>();
        foreach (var file in files)
        {
            var statement = Read(file);
            var plan = ImportPlan.Of(statement, account, entries.Select(e => e.ImportKey!).ToHashSet(), Guid.NewGuid(), Guid.NewGuid(), Today, Now);
            Assert.True(statement.AddsUp());
            Assert.Equal(0, plan.Count(ImportLineStatus.Invalid) + plan.Count(ImportLineStatus.Repeated));
            entries.AddRange(plan.Entries);
        }

        return entries;
    }

    [Fact]
    public void Every_sample_is_in_the_folder_and_is_read_as_a_statement()
    {
        var samples = AdministratorFiles.Samples();
        if (Environment.GetEnvironmentVariable("SINDICO_WRITE_SAMPLES") == "1")
            foreach (var (name, bytes) in samples) File.WriteAllBytes(Path.Combine(Folder(), name), bytes);

        var kept = Directory.GetFiles(Folder()).Select(Path.GetFileName).Where(f => !f!.EndsWith(".md", StringComparison.Ordinal)).Order();

        Assert.Equal(samples.Keys.Order(), kept);
        Assert.All(samples.Keys, name => Assert.NotEmpty(Read(name).Lines));
    }

    [Fact]
    public void The_residential_account_points_out_the_four_kinds_of_finding_in_november()
    {
        var entries = Import("Residencial",
            "exemplo_residencial_conta-corrente_2026-10.xlsx", "exemplo_residencial_conta-corrente_2026-11.xlsx", "exemplo_residencial_conta-corrente_2026-12.xlsx");

        var findings = Anomalies.Of(new DateOnly(2026, 11, 1), entries);
        string[] Of(FindingKind kind) => [.. findings.Where(f => f.Kind == kind).SelectMany(f => f.EntryIds).Select(id => entries.Single(e => e.Id == id).Bill!)];

        Assert.Equal(28, entries.Count);
        Assert.Equal(["ENERGIA ELETRICA", "ENERGIA ELETRICA"], Of(FindingKind.Duplicate));
        Assert.Equal(["ENERGIA ELETRICA", "ENERGIA ELETRICA"], Of(FindingKind.AboveAverage));
        Assert.Equal(["ELEVADOR - MANUTENÇÃO"], Of(FindingKind.PartsInMaintenance));
        Assert.Equal(["ÁGUA E ESGOTO"], Of(FindingKind.OutOfCompetence));
        Assert.Equal(4, findings.Count);
        Assert.Empty(Anomalies.Of(new DateOnly(2026, 10, 1), entries));
        Assert.Empty(Anomalies.Of(new DateOnly(2026, 12, 1), entries));
    }

    [Fact]
    public void Each_month_opens_with_the_balance_the_month_before_closed_with()
    {
        var (october, november, december) = (Read("exemplo_residencial_conta-corrente_2026-10.xlsx"),
            Read("exemplo_residencial_conta-corrente_2026-11.xlsx"), Read("exemplo_residencial_conta-corrente_2026-12.xlsx"));
        var (generalDecember, generalJanuary) = (Read("exemplo_geral_balancete_2025-12.pdf"), Read("exemplo_geral_balancete_2026-01.pdf"));

        Assert.Equal(october.ClosingBalanceCents, november.OpeningBalanceCents);
        Assert.Equal(november.ClosingBalanceCents, december.OpeningBalanceCents);
        Assert.Equal(generalDecember.ClosingBalanceCents, generalJanuary.OpeningBalanceCents);
        Assert.Equal((148_025L, 98_010L, 152_000L), (october.DelinquencyCents, november.DelinquencyCents, december.DelinquencyCents));
    }

    [Fact]
    public void The_reserve_fund_sample_carries_only_the_balance_of_the_fund()
    {
        var fund = Read("exemplo_residencial_fundo-de-reserva_2026-11.xlsx");

        Assert.Equal((StatementBook.ReserveFund, 810_875L, null), (fund.Book, fund.ReserveFundCents, fund.ClosingBalanceCents));
    }

    [Fact]
    public void In_the_general_account_the_fee_of_the_manager_doubles_in_january_and_is_pointed_out()
    {
        var entries = Import("", "exemplo_geral_balancete_2025-12.pdf", "exemplo_geral_balancete_2026-01.pdf");

        var finding = Assert.Single(Anomalies.Of(new DateOnly(2026, 1, 1), entries));

        Assert.Equal((FindingKind.AboveAverage, 600_000L, 300_000L), (finding.Kind, finding.AmountCents, finding.ReferenceCents));
        Assert.Equal("SINDICO PROFISSIONAL", entries.Single(e => e.Id == finding.EntryIds[0]).Bill);
    }
}
