using System.Globalization;
using System.IO.Compression;
using System.Xml;
using System.Xml.Linq;
using Sindico.Finance.Domain;

namespace Sindico.Finance.Infrastructure;

/// <summary>
///     Provides the readers of statement files, one per layout the application knows.
/// </summary>
public static class StatementReaders
{
    private static readonly IStatementReader[] All = [new PanelSheetReader(), new BalanceSheetPdfReader(), new SheetStatementReader()];

    /// <summary>
    ///     Reads a statement with the first reader that recognizes the file, or returns <see langword="null" /> when
    ///     none does.
    /// </summary>
    public static ParsedStatement? Read(byte[] file)
    {
        foreach (var reader in All)
        {
            using var stream = new MemoryStream(file, writable: false);
            if (reader.Read(stream) is { } statement) return statement;
        }

        return null;
    }
}

/// <summary>
///     Represents a cell of a sheet: its text and, when the cell holds a number, the number.
/// </summary>
public readonly record struct SheetCell(string Text, double? Number)
{
    public bool IsEmpty => string.IsNullOrEmpty(Text);
}

/// <summary>
///     Reads the cells of the sheets of an Excel workbook (.xlsx).
/// </summary>
/// <remarks>
///     A workbook is a ZIP of XML files. Only values are read: formats and formulas are ignored.
///     The sizes are capped, so a file built to expand without end is refused instead of read.
/// </remarks>
public static class Xlsx
{
    public const int MaxRows = 20_000;
    public const int MaxColumns = 50;
    public const long MaxPartSize = 40 * 1024 * 1024;

    public const int MaxSheets = 20;

    private static readonly XNamespace Main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    private static readonly XNamespace Relations = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    private static readonly XNamespace Package = "http://schemas.openxmlformats.org/package/2006/relationships";

    /// <summary>
    ///     Returns the rows of every sheet by the plain name of the sheet (lower case, no accents), or
    ///     <see langword="null" /> when the file is not a workbook.
    /// </summary>
    public static IReadOnlyDictionary<string, IReadOnlyList<SheetCell[]>>? Sheets(Stream file)
    {
        try
        {
            using var zip = new ZipArchive(file, ZipArchiveMode.Read, leaveOpen: true);
            if (zip.GetEntry("xl/workbook.xml") is not { } book || Load(book) is not { } workbook) return null;
            var targets = zip.GetEntry("xl/_rels/workbook.xml.rels") is { } rels && Load(rels) is { } relations
                ? relations.Root!.Elements(Package + "Relationship").Where(r => r.Attribute("Id") is not null && r.Attribute("Target") is not null)
                    .GroupBy(r => (string)r.Attribute("Id")!).ToDictionary(g => g.Key, g => (string)g.First().Attribute("Target")!, StringComparer.Ordinal)
                : [];
            var strings = Strings(zip);

            var sheets = new Dictionary<string, IReadOnlyList<SheetCell[]>>(StringComparer.Ordinal);
            foreach (var sheet in workbook.Descendants(Main + "sheet").Take(MaxSheets))
            {
                var name = PlainText.Of((string?)sheet.Attribute("name"));
                if (!targets.TryGetValue((string?)sheet.Attribute(Relations + "id") ?? "", out var target)) continue;
                var path = target.StartsWith('/') ? target[1..] : "xl/" + target;
                if (zip.GetEntry(path) is not { } part || Load(part) is not { } cells || RowsOf(cells, strings) is not { } rows) return null;
                sheets.TryAdd(name, rows);
            }

            return sheets;
        }
        catch (Exception e) when (e is InvalidDataException or XmlException or NotSupportedException)
        {
            return null;
        }
    }

    private static List<string> Strings(ZipArchive zip) =>
        zip.GetEntry("xl/sharedStrings.xml") is { } shared && Load(shared) is { } table
            ? table.Root!.Elements(Main + "si").Select(TextOf).ToList()
            : [];

    private static List<SheetCell[]>? RowsOf(XDocument cells, List<string> strings)
    {
        var rows = new List<SheetCell[]>();
        foreach (var row in cells.Descendants(Main + "row"))
        {
            if (rows.Count == MaxRows) return null;
            var line = new SheetCell[MaxColumns];
            Array.Fill(line, new SheetCell("", null));
            var next = 0;
            foreach (var cell in row.Elements(Main + "c"))
            {
                var column = ColumnOf((string?)cell.Attribute("r")) ?? next;
                next = column + 1;
                if (column < MaxColumns) line[column] = Cell(cell, strings);
            }

            rows.Add(line);
        }

        return rows;
    }

    /// <summary>
    ///     Returns the rows of the first sheet, or <see langword="null" /> when the file is not a workbook.
    /// </summary>
    public static IReadOnlyList<SheetCell[]>? Rows(Stream file)
    {
        try
        {
            using var zip = new ZipArchive(file, ZipArchiveMode.Read, leaveOpen: true);
            var sheet = zip.Entries.Where(e => e.FullName.StartsWith("xl/worksheets/", StringComparison.OrdinalIgnoreCase)
                    && e.FullName.EndsWith(".xml", StringComparison.OrdinalIgnoreCase))
                .OrderBy(e => e.FullName.Length).ThenBy(e => e.FullName, StringComparer.OrdinalIgnoreCase).FirstOrDefault();
            if (sheet is null || Load(sheet) is not { } cells) return null;
            return RowsOf(cells, Strings(zip));
        }
        catch (Exception e) when (e is InvalidDataException or XmlException or NotSupportedException)
        {
            return null;
        }
    }

    private static XDocument? Load(ZipArchiveEntry entry)
    {
        if (entry.Length > MaxPartSize) return null;
        using var stream = entry.Open();
        using var reader = XmlReader.Create(stream, new XmlReaderSettings { DtdProcessing = DtdProcessing.Prohibit, XmlResolver = null });
        return XDocument.Load(reader);
    }

    private static string TextOf(XElement item) => string.Concat(item.Descendants(Main + "t").Select(t => t.Value));

    private static int? ColumnOf(string? reference)
    {
        if (string.IsNullOrEmpty(reference)) return null;
        var column = 0;
        foreach (var c in reference.TakeWhile(char.IsAsciiLetter)) column = column * 26 + (char.ToUpperInvariant(c) - 'A' + 1);
        return column == 0 ? null : column - 1;
    }

    private static SheetCell Cell(XElement cell, List<string> strings)
    {
        var type = (string?)cell.Attribute("t");
        if (type == "inlineStr") return new SheetCell(TextOf(cell).Trim(), null);
        var value = cell.Element(Main + "v")?.Value ?? "";
        if (type == "s")
            return new SheetCell(int.TryParse(value, NumberStyles.None, CultureInfo.InvariantCulture, out var i) && i < strings.Count ? strings[i].Trim() : "", null);
        if (type is "str" or "b" or "e") return new SheetCell(value.Trim(), null);
        return double.TryParse(value, NumberStyles.Float, CultureInfo.InvariantCulture, out var number)
            ? new SheetCell(value, number)
            : new SheetCell(value.Trim(), null);
    }
}

/// <summary>
///     Reads a statement laid out as a sheet with one line per entry under a row of column titles.
/// </summary>
/// <remarks>
///     <para>
///         The columns are found by their titles, in any order: the date, the description ("Histórico" or
///         "Descrição"), and either a credit and a debit column or a single signed amount. Supplier and month of
///         reference ("Competência") are read when present.
///     </para>
///     <para>
///         Above the titles, a row labelled "Conta" names the account. Below the entries, rows labelled "Saldo final",
///         "Fundo de reserva", "Fundo de eventos" and "Inadimplência" carry the numbers the administrator informs.
///     </para>
///     <para>
///         This layout was drawn before a real export of an administrator was at hand, and stays as the plain sheet
///         anyone can fill in. The real exports have their own readers in <c>AdministratorReaders.cs</c>.
///     </para>
/// </remarks>
public sealed class SheetStatementReader : IStatementReader
{
    private static readonly string[] DescriptionTitles = ["historico", "descricao", "lancamento"];
    private static readonly string[] SupplierTitles = ["fornecedor", "favorecido"];
    private static readonly string[] CompetenceTitles = ["competencia", "mes de competencia", "referencia"];
    private static readonly string[] CreditTitles = ["credito", "creditos", "entrada", "entradas", "receita", "receitas"];
    private static readonly string[] DebitTitles = ["debito", "debitos", "saida", "saidas", "despesa", "despesas"];
    private static readonly string[] DateFormats = ["dd/MM/yyyy", "d/M/yyyy", "yyyy-MM-dd", "dd/MM/yy"];
    private static readonly string[] MonthFormats = ["MM/yyyy", "M/yyyy", "yyyy-MM"];

    public ParsedStatement? Read(Stream file)
    {
        if (Xlsx.Rows(file) is not { } rows) return null;
        var header = rows.ToList().FindIndex(row => Find(row, ["data"]) >= 0 && Find(row, DescriptionTitles) >= 0);
        if (header < 0) return null;

        var titles = rows[header];
        int date = Find(titles, ["data"]), description = Find(titles, DescriptionTitles), supplier = Find(titles, SupplierTitles),
            competence = Find(titles, CompetenceTitles), credit = Find(titles, CreditTitles), debit = Find(titles, DebitTitles),
            amount = Find(titles, ["valor"]);
        if ((credit < 0 || debit < 0) && amount < 0) return null;

        string? account = null;
        foreach (var row in rows.Take(header))
        {
            var label = Array.FindIndex(row, c => !c.IsEmpty);
            if (label >= 0 && PlainText.Of(row[label].Text) is "conta" or "extrato da conta")
                account = row.Skip(label + 1).FirstOrDefault(c => !c.IsEmpty).Text;
        }

        var lines = new List<StatementLine>();
        long? closing = null, reserve = null, events = null, delinquency = null;
        foreach (var row in rows.Skip(header + 1))
        {
            if (DateOf(row[date]) is not { } day)
            {
                var label = PlainText.Of(row.FirstOrDefault(c => !c.IsEmpty).Text);
                var value = CentsOf(row.LastOrDefault(c => !c.IsEmpty));
                if (label.StartsWith("saldo final", StringComparison.Ordinal) || label.StartsWith("saldo atual", StringComparison.Ordinal)) closing = value ?? closing;
                else if (label.Contains("fundo de reserva", StringComparison.Ordinal)) reserve = value ?? reserve;
                else if (label.Contains("fundo de eventos", StringComparison.Ordinal)) events = value ?? events;
                else if (label.Contains("inadimpl", StringComparison.Ordinal)) delinquency = value ?? delinquency;
                continue;
            }

            var text = row[description].Text;
            long cents;
            EntryKind kind;
            if (credit >= 0 && debit >= 0)
            {
                long? income = CentsOf(row[credit]), expense = CentsOf(row[debit]);
                kind = income is > 0 or < 0 ? EntryKind.Income : EntryKind.Expense;
                cents = Math.Abs((kind == EntryKind.Income ? income : expense) ?? 0);
            }
            else
            {
                var signed = CentsOf(row[amount]) ?? 0;
                kind = signed > 0 ? EntryKind.Income : EntryKind.Expense;
                cents = Math.Abs(signed);
            }

            // A line that only carries the balance forward is not money coming in or going out.
            if (cents == 0 && PlainText.Of(text).StartsWith("saldo", StringComparison.Ordinal)) continue;

            lines.Add(new StatementLine(
                day, text, supplier >= 0 && !row[supplier].IsEmpty ? row[supplier].Text : null,
                competence >= 0 ? MonthOf(row[competence]) : null, kind, cents));
        }

        return new ParsedStatement(account, lines, closing, reserve, events, delinquency);
    }

    private static int Find(SheetCell[] row, string[] titles) =>
        Array.FindIndex(row, c => titles.Contains(PlainText.Of(c.Text), StringComparer.Ordinal));

    /// <summary>
    ///     Returns the day in a cell: the serial number Excel keeps for a date, or a date written as text.
    /// </summary>
    public static DateOnly? DateOf(SheetCell cell)
    {
        if (cell.Number is { } serial)
            return serial is >= 1 and < 2_958_466 ? DateOnly.FromDateTime(DateTime.FromOADate(Math.Floor(serial))) : null;
        return DateOnly.TryParseExact(cell.Text, DateFormats, CultureInfo.InvariantCulture, DateTimeStyles.None, out var day) ? day : null;
    }

    /// <summary>
    ///     Returns the first day of the month in a cell written as a date or as month and year.
    /// </summary>
    public static DateOnly? MonthOf(SheetCell cell)
    {
        var day = DateOf(cell)
            ?? (DateOnly.TryParseExact(cell.Text, MonthFormats, CultureInfo.InvariantCulture, DateTimeStyles.None, out var month) ? month : null);
        return day is { } d ? new DateOnly(d.Year, d.Month, 1) : null;
    }

    /// <summary>
    ///     Returns the amount in a cell in cents: a number, or text in the Brazilian form, such as "R$ 1.234,56".
    /// </summary>
    public static long? CentsOf(SheetCell cell)
    {
        if (cell.Number is { } number) return Math.Abs(number) > Money.MaxCents ? null : ToCents(AsShown(number));
        var text = (cell.Text ?? "").Replace("R$", "", StringComparison.OrdinalIgnoreCase).Replace(" ", "", StringComparison.Ordinal).Replace(" ", "", StringComparison.Ordinal);
        if (text.Length == 0) return null;
        var negative = text.StartsWith('-') || text.StartsWith('(') || text.EndsWith('-');
        text = text.Trim('-', '(', ')', '+');
        if (text.Contains(',', StringComparison.Ordinal)) text = text.Replace(".", "", StringComparison.Ordinal).Replace(',', '.');
        if (!decimal.TryParse(text, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var value)) return null;
        return ToCents(negative ? -value : value);
    }

    /// <summary>
    ///     Returns a number of a sheet as the spreadsheet shows it, with 15 significant digits.
    /// </summary>
    /// <remarks>
    ///     Since .NET 11 a cast from <see cref="double" /> to <see cref="decimal" /> keeps every binary digit, so 10.045,
    ///     stored as 10.04499999…, would lose a cent when rounded.
    /// </remarks>
    private static decimal AsShown(double number) =>
        decimal.Parse(number.ToString("G15", CultureInfo.InvariantCulture), NumberStyles.Float, CultureInfo.InvariantCulture);

    private static long? ToCents(decimal value) =>
        Math.Abs(value) > Money.MaxCents ? null : (long)Math.Round(value * 100, MidpointRounding.AwayFromZero);
}
