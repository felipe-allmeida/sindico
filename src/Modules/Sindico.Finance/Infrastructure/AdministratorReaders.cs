using System.Globalization;
using System.Text.RegularExpressions;
using Sindico.Finance.Domain;
using UglyToad.PdfPig;

namespace Sindico.Finance.Infrastructure;

/// <summary>
///     Provides what the readers of the statements of an administrator share: how a line says its month, its unit and
///     its heading.
/// </summary>
/// <remarks>
///     The administrator writes everything about a line in one text, such as
///     "ENERGIA ELETRICA NR. DOC: 123 10/2026 FORNECEDOR" or "CONDOMINIO AP 101 (RES)-11/2026".
/// </remarks>
public static partial class StatementText
{
    private static readonly string[] Months = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

    [GeneratedRegex(@"(?<![\d/])(0[1-9]|1[0-2])/(20\d\d)(?![\d/])", RegexOptions.CultureInvariant)]
    private static partial Regex NumberedMonth();

    [GeneratedRegex(@"\b(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?/(20\d\d|\d\d)\b", RegexOptions.CultureInvariant)]
    private static partial Regex NamedMonth();

    [GeneratedRegex(@"\b(AP|APTO|APART|LOJA|SALA|BOX|VAGA|CONJ)\.?\s+(\d+[A-Z]?)\b", RegexOptions.CultureInvariant | RegexOptions.IgnoreCase)]
    private static partial Regex UnitName();

    /// <summary>
    ///     Returns the first day of the month a description refers to, written as "10/2026" or "OUT/26", or nothing
    ///     when it names no month. A month inside a full date, such as "05/11/2026", does not count.
    /// </summary>
    public static DateOnly? CompetenceOf(string? description)
    {
        var text = description ?? "";
        if (NumberedMonth().Match(text) is { Success: true } numbered)
            return new DateOnly(int.Parse(numbered.Groups[2].ValueSpan, CultureInfo.InvariantCulture), int.Parse(numbered.Groups[1].ValueSpan, CultureInfo.InvariantCulture), 1);
        if (NamedMonth().Match(PlainText.Of(text)) is not { Success: true } named) return null;
        var year = int.Parse(named.Groups[2].ValueSpan, CultureInfo.InvariantCulture);
        return new DateOnly(year < 100 ? 2000 + year : year, Array.IndexOf(Months, named.Groups[1].Value) + 1, 1);
    }

    /// <summary>
    ///     Returns the unit named in a description, such as "AP 101", or nothing.
    /// </summary>
    public static string? UnitOf(string? description) =>
        UnitName().Match(description ?? "") is { Success: true } unit
            ? unit.Groups[1].Value.ToUpperInvariant() + " " + unit.Groups[2].Value.ToUpperInvariant()
            : null;

    /// <summary>
    ///     Returns the heading a description starts with, among the headings the statement sums its lines under, or
    ///     nothing. The longest heading wins.
    /// </summary>
    public static string? BillOf(string? description, IEnumerable<string> headings)
    {
        var text = PlainText.Of(description);
        return headings
            .Where(h => PlainText.Of(h) is { Length: > 0 } plain && (text == plain || text.StartsWith(plain + " ", StringComparison.Ordinal)))
            .OrderByDescending(h => h.Length).FirstOrDefault();
    }

    /// <summary>
    ///     Returns which book a statement is about from the name the administrator gives it. The reserve fund comes
    ///     as "FUNDO DE RESERVA" in the statement of one part of the building and as "FUNDO RESERVA" in the general one.
    /// </summary>
    public static StatementBook BookOf(string? name) => PlainText.Of(name) switch
    {
        "conta corrente" => StatementBook.CurrentAccount,
        "fundo de reserva" or "fundo reserva" => StatementBook.ReserveFund,
        _ => StatementBook.Other,
    };

    /// <summary>
    ///     Returns a statement with each number in its place: of a fund, the closing balance is the fund itself.
    /// </summary>
    public static ParsedStatement Build(
        string? account, StatementBook book, DateOnly? month, IReadOnlyList<StatementLine> lines, long? opening, long? closing,
        long? delinquency, long? income, long? expense) =>
        new(account, lines, book == StatementBook.CurrentAccount ? closing : null, book == StatementBook.ReserveFund ? closing : null, null,
            book == StatementBook.CurrentAccount ? delinquency : null, book, month, opening, income, expense);
}

/// <summary>
///     Reads the Excel file the panel of the administrator exports for one book of one account in one month
///     ("Painel financeiro &gt; Extrato por conta &gt; Exportar para Excel").
/// </summary>
/// <remarks>
///     <para>
///         The workbook has the sheets "Informações gerais" (which account, which book and which month), "Lançamentos"
///         (date, description, debit, credit, balance), "Resumo das despesas" and "Resumo de receitas" (the totals by
///         heading) and "Controle" (the payment slips issued, paid and late).
///     </para>
///     <para>
///         The first line carries the balance of the month before, and the last two the totals and the closing
///         balance. The name of who exported the file is in the first sheet and is never read.
///     </para>
/// </remarks>
public sealed class PanelSheetReader : IStatementReader
{
    public ParsedStatement? Read(Stream file)
    {
        if (Xlsx.Sheets(file) is not { } sheets || !sheets.TryGetValue("informacoes gerais", out var info)
            || !sheets.TryGetValue("lancamentos", out var rows) || rows.Count == 0)
            return null;

        string? Info(string label) => info.FirstOrDefault(r => PlainText.Of(r[0].Text) == label)?[1].Text;
        int Column(string title) => Array.FindIndex(rows[0], c => PlainText.Of(c.Text) == title);
        int date = Column("data"), description = Column("descricao"), debit = Column("debito"), credit = Column("credito");
        if (date < 0 || description < 0 || debit < 0 || credit < 0) return null;

        var book = StatementText.BookOf(Info("nome do bloco"));
        var month = SheetStatementReader.MonthOf(new SheetCell(Info("competencia") ?? "", null));
        string[] expenses = Headings(sheets.GetValueOrDefault("resumo das despesas")), incomes = Headings(sheets.GetValueOrDefault("resumo de receitas"));

        var lines = new List<StatementLine>();
        long? opening = null, closing = null, declaredIncome = null, declaredExpense = null;
        foreach (var row in rows.Skip(1))
        {
            var text = string.Join(' ', row[description].Text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
            long? income = SheetStatementReader.CentsOf(row[credit]), expense = SheetStatementReader.CentsOf(row[debit]);
            var signed = (income ?? 0) - (expense ?? 0);
            switch (PlainText.Of(text))
            {
                case "saldo mes anterior": opening = signed; continue;
                case "saldo final": closing = signed; continue;
                case "total": (declaredIncome, declaredExpense) = (income ?? 0, expense ?? 0); continue;
            }

            if (SheetStatementReader.DateOf(row[date]) is not { } day) continue;
            var kind = signed > 0 ? EntryKind.Income : EntryKind.Expense;
            lines.Add(new StatementLine(
                day, text, null, StatementText.CompetenceOf(text), kind, Math.Abs(signed),
                StatementText.BillOf(text, kind == EntryKind.Income ? incomes : expenses),
                kind == EntryKind.Income ? StatementText.UnitOf(text) : null));
        }

        var late = sheets.GetValueOrDefault("controle")?.FirstOrDefault(r => PlainText.Of(r[1].Text).Contains("inadimpl", StringComparison.Ordinal));
        var account = string.Join(' ', (Info("nome do condominio") ?? "").Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
        return StatementText.Build(
            account.Length == 0 ? null : account, book, month, lines, opening, closing, late is null ? null : SheetStatementReader.CentsOf(late[2]),
            declaredIncome, declaredExpense);
    }

    private static string[] Headings(IReadOnlyList<SheetCell[]>? summary) => summary is null
        ? []
        : [.. summary.Skip(1).Select(r => r[0].Text).Where(t => t.Length > 0 && PlainText.Of(t) != "total de taxas").Distinct(StringComparer.Ordinal)];
}

/// <summary>
///     Reads the monthly statement the administrator closes in PDF ("balancete"), one file per account.
/// </summary>
/// <remarks>
///     <para>
///         The title names the account and the line under it the month. The section "Extrato: CONTA CORRENTE" lists
///         date, description, debit, credit and balance, from "SALDO MES ANTERIOR" to "TOTAL" and "SALDO FINAL", and
///         may break across pages. A long description wraps to a second line. The sections "Resumo de despesas" and
///         "Resumo de receitas" sum the lines by heading, and "Controle de DOCs" counts the payment slips issued, paid
///         and still open.
///     </para>
///     <para>
///         Whether a line is a debit or a credit comes from how the balance moves from one line to the next, so the
///         reader does not depend on where each column is drawn. The names of the adviser and of the manager on the
///         first page are never read.
///     </para>
/// </remarks>
public sealed partial class BalanceSheetPdfReader : IStatementReader
{
    public const int MaxPages = 200;
    private const double SameLine = 2.5;

    private enum Section { None, Entries, Expenses, Incomes, Slips }

    [GeneratedRegex(@"(?:\s*R\$\s*-?\d[\d.]*,\d{2})+\s*$", RegexOptions.CultureInvariant)]
    private static partial Regex TrailingAmounts();

    [GeneratedRegex(@"-?\d[\d.]*,\d{2}", RegexOptions.CultureInvariant)]
    private static partial Regex Amount();

    [GeneratedRegex(@"^(\d{2}/\d{2}/\d{2})(?!\d)\s*(.*)$", RegexOptions.CultureInvariant)]
    private static partial Regex DatedLine();

    [GeneratedRegex(@"R\$\s*(\d[\d.]*,\d{2})", RegexOptions.CultureInvariant)]
    private static partial Regex FirstAmount();

    private sealed class Row(DateOnly date)
    {
        public DateOnly Date { get; } = date;
        public List<string> Text { get; } = [];
        public List<long> Amounts { get; } = [];
    }

    public ParsedStatement? Read(Stream file)
    {
        if (TextLines(file) is not { } text) return null;

        var section = Section.None;
        string? account = null, bookName = null;
        DateOnly? month = null;
        var rows = new List<Row>();
        Row? open = null;
        long? declaredIncome = null, declaredExpense = null, slipsOpen = null, slipsLate = null;
        List<string> expenses = [], incomes = [];
        var titles = false;

        foreach (var line in text)
        {
            var plain = PlainText.Of(line);
            if (plain.Contains("pagina ", StringComparison.Ordinal) && plain.Contains(" de ", StringComparison.Ordinal) && char.IsDigit(plain[^1])) continue;
            if (section == Section.None && account is null && line.StartsWith("EXTRATO ", StringComparison.Ordinal)) { account = line[8..].Trim(); continue; }
            if (plain.StartsWith("competencia:", StringComparison.Ordinal)) { month ??= SheetStatementReader.MonthOf(new SheetCell(line[(line.IndexOf(':', StringComparison.Ordinal) + 1)..].Trim(), null)); continue; }
            if (plain.StartsWith("extrato:", StringComparison.Ordinal)) { section = Section.Entries; bookName ??= line[(line.IndexOf(':', StringComparison.Ordinal) + 1)..].Trim(); continue; }
            if (plain is "resumo de despesas" or "resumo das despesas") { section = Section.Expenses; open = null; continue; }
            if (plain is "resumo de receitas" or "resumo das receitas") { section = Section.Incomes; open = null; continue; }
            if (plain.StartsWith("controle de docs", StringComparison.Ordinal)) { section = Section.Slips; open = null; continue; }

            var tail = TrailingAmounts().Match(line);
            var words = (tail.Success ? line[..tail.Index] : line).Trim();
            var amounts = tail.Success ? Amount().Matches(tail.Value).Select(m => Cents(m.Value)).ToList() : [];
            switch (section)
            {
                case Section.Entries when plain.StartsWith("data historico", StringComparison.Ordinal):
                    titles = true;
                    break;
                case Section.Entries when DatedLine().Match(words) is { Success: true } dated
                    && DateOnly.TryParseExact(dated.Groups[1].Value, "dd/MM/yy", CultureInfo.InvariantCulture, DateTimeStyles.None, out var day):
                    rows.Add(open = new Row(day));
                    if (dated.Groups[2].Value.Length > 0) open.Text.Add(dated.Groups[2].Value);
                    open.Amounts.AddRange(amounts);
                    break;
                case Section.Entries when PlainText.Of(words) == "total":
                    open = null;
                    if (amounts.Count == 2) (declaredExpense, declaredIncome) = (amounts[0], amounts[1]);
                    break;
                case Section.Entries when PlainText.Of(words) == "saldo final":
                    open = null;
                    break;
                case Section.Entries when open is not null:
                    if (words.Length > 0) open.Text.Add(words);
                    open.Amounts.AddRange(amounts);
                    break;
                case Section.Expenses or Section.Incomes when amounts.Count == 1 && words.Length > 0 && PlainText.Of(words) != "total de taxas":
                    (section == Section.Expenses ? expenses : incomes).Add(words);
                    break;
                case Section.Slips when FirstAmount().Match(line) is { Success: true } total:
                    if (plain.Contains("inadimpl", StringComparison.Ordinal)) slipsLate = Cents(total.Groups[1].Value);
                    else if (plain.Contains("em aberto", StringComparison.Ordinal)) slipsOpen = Cents(total.Groups[1].Value);
                    break;
            }
        }

        if (!titles) return null;

        // Each line shows its amount and the balance after it; the way the balance moved says debit or credit.
        var lines = new List<StatementLine>();
        long? opening = null, balance = null;
        foreach (var row in rows)
        {
            if (row.Amounts.Count != 2) return null;
            var (amount, after) = (Math.Abs(row.Amounts[0]), row.Amounts[1]);
            var description = string.Join(' ', row.Text);
            if (PlainText.Of(description) == "saldo mes anterior")
            {
                opening = balance = after;
                continue;
            }

            var before = balance ?? 0;
            EntryKind kind;
            if (after == before - amount) kind = EntryKind.Expense;
            else if (after == before + amount) kind = EntryKind.Income;
            else return null;
            balance = after;
            lines.Add(new StatementLine(
                row.Date, description, null, StatementText.CompetenceOf(description), kind, amount,
                StatementText.BillOf(description, kind == EntryKind.Income ? incomes : expenses),
                kind == EntryKind.Income ? StatementText.UnitOf(description) : null));
        }

        return StatementText.Build(
            account, StatementText.BookOf(bookName), month, lines, opening, balance, slipsLate ?? slipsOpen, declaredIncome, declaredExpense);
    }

    private static long Cents(string brazilian) =>
        SheetStatementReader.CentsOf(new SheetCell(brazilian, null)) ?? 0;

    /// <summary>
    ///     Returns the lines of text of the PDF, top to bottom, or <see langword="null" /> when the file is not a PDF.
    /// </summary>
    private static List<string>? TextLines(Stream file)
    {
        Span<byte> head = stackalloc byte[5];
        if (file.ReadAtLeast(head, 5, throwOnEndOfStream: false) < 5 || !head.SequenceEqual("%PDF-"u8)) return null;
        file.Position = 0;
        try
        {
            using var pdf = PdfDocument.Open(file);
            if (pdf.NumberOfPages > MaxPages) return null;
            var lines = new List<string>();
            for (var n = 1; n <= pdf.NumberOfPages; n++)
            {
                var words = pdf.GetPage(n).GetWords().Where(w => !string.IsNullOrWhiteSpace(w.Text))
                    .OrderByDescending(w => w.BoundingBox.Bottom).ToList();
                var row = new List<UglyToad.PdfPig.Content.Word>();
                double? baseline = null;
                foreach (var word in words)
                {
                    if (baseline is { } y && Math.Abs(y - word.BoundingBox.Bottom) > SameLine)
                    {
                        lines.Add(string.Join(' ', row.OrderBy(w => w.BoundingBox.Left).Select(w => w.Text.Trim())));
                        row.Clear();
                        baseline = null;
                    }

                    baseline ??= word.BoundingBox.Bottom;
                    row.Add(word);
                }

                if (row.Count > 0) lines.Add(string.Join(' ', row.OrderBy(w => w.BoundingBox.Left).Select(w => w.Text.Trim())));
            }

            return lines;
        }
        catch (Exception e) when (e is not OutOfMemoryException)
        {
            return null;
        }
    }
}
