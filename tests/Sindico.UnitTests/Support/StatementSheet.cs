using System.Globalization;
using System.IO.Compression;
using System.Security;
using System.Text;

namespace Sindico.UnitTests.Support;

/// <summary>
///     Builds Excel workbooks for the tests, with invented statements in the layout the application reads.
/// </summary>
/// <remarks>
///     A cell is text, a number, a date (written as the serial number Excel keeps) or nothing. No real statement of
///     any building is kept in the repository.
/// </remarks>
public static class StatementSheet
{
    public static readonly object?[] Titles = ["Data", "Histórico", "Fornecedor", "Competência", "Crédito", "Débito", "Saldo"];

    /// <summary>
    ///     Returns a statement line: money that went out, or that came in when <paramref name="credit" /> is set.
    /// </summary>
    public static object?[] Line(DateOnly date, string description, decimal? debit, string? supplier = null, string? competence = null, decimal? credit = null) =>
        [date, description, supplier, competence, credit, debit, null];

    /// <summary>
    ///     Returns a whole statement: the account, the titles, the lines and the numbers the administrator informs.
    /// </summary>
    public static byte[] Statement(
        string? account, IEnumerable<object?[]> lines, decimal? closing = null, decimal? reserve = null, decimal? events = null,
        decimal? delinquency = null, bool shared = false)
    {
        var rows = new List<object?[]> { new object?[] { "Extrato da conta", account }, new object?[] { "Período", "01/11/2026 a 30/11/2026" }, Array.Empty<object?>(), Titles };
        rows.AddRange(lines);
        rows.Add([]);
        if (closing is not null) rows.Add(["Saldo final", null, null, null, null, null, closing]);
        if (reserve is not null) rows.Add(["Fundo de reserva", null, null, null, null, null, reserve]);
        if (events is not null) rows.Add(["Fundo de eventos", null, null, null, null, null, events]);
        if (delinquency is not null) rows.Add(["Inadimplência", null, null, null, null, null, delinquency]);
        return Workbook(rows, shared);
    }

    /// <summary>
    ///     Returns a workbook with one sheet holding the rows.
    /// </summary>
    /// <param name="rows">The rows, each a list of cells.</param>
    /// <param name="shared">Whether texts go to the shared table, as Excel writes them, instead of inside each cell.</param>
    public static byte[] Workbook(IEnumerable<object?[]> rows, bool shared = false)
    {
        var strings = new List<string>();
        var sheet = new StringBuilder("<?xml version=\"1.0\" encoding=\"UTF-8\"?><worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><sheetData>");
        var r = 0;
        foreach (var row in rows)
        {
            sheet.Append(CultureInfo.InvariantCulture, $"<row r=\"{++r}\">");
            for (var c = 0; c < row.Length; c++)
            {
                var at = $"{(char)('A' + c)}{r}";
                switch (row[c])
                {
                    case null: break;
                    case string text when shared:
                        strings.Add(text);
                        sheet.Append(CultureInfo.InvariantCulture, $"<c r=\"{at}\" t=\"s\"><v>{strings.Count - 1}</v></c>");
                        break;
                    case string text:
                        sheet.Append(CultureInfo.InvariantCulture, $"<c r=\"{at}\" t=\"inlineStr\"><is><t>{SecurityElement.Escape(text)}</t></is></c>");
                        break;
                    case DateOnly date:
                        sheet.Append(CultureInfo.InvariantCulture, $"<c r=\"{at}\"><v>{date.ToDateTime(TimeOnly.MinValue).ToOADate()}</v></c>");
                        break;
                    case IFormattable number:
                        sheet.Append(CultureInfo.InvariantCulture, $"<c r=\"{at}\"><v>{number.ToString(null, CultureInfo.InvariantCulture)}</v></c>");
                        break;
                    default: throw new ArgumentException("A cell is text, a number, a date or nothing.", nameof(rows));
                }
            }

            sheet.Append("</row>");
        }

        sheet.Append("</sheetData></worksheet>");
        var table = "<?xml version=\"1.0\" encoding=\"UTF-8\"?><sst xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\">"
            + string.Concat(strings.Select(s => $"<si><t>{SecurityElement.Escape(s)}</t></si>")) + "</sst>";
        var parts = new Dictionary<string, string>
        {
            ["[Content_Types].xml"] = "<?xml version=\"1.0\" encoding=\"UTF-8\"?><Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/><Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/><Override PartName=\"/xl/sharedStrings.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml\"/></Types>",
            ["_rels/.rels"] = "<?xml version=\"1.0\" encoding=\"UTF-8\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\"/></Relationships>",
            ["xl/workbook.xml"] = "<?xml version=\"1.0\" encoding=\"UTF-8\"?><workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\"><sheets><sheet name=\"Extrato\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>",
            ["xl/_rels/workbook.xml.rels"] = "<?xml version=\"1.0\" encoding=\"UTF-8\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet1.xml\"/><Relationship Id=\"rId2\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings\" Target=\"sharedStrings.xml\"/></Relationships>",
            ["xl/worksheets/sheet1.xml"] = sheet.ToString(),
            ["xl/sharedStrings.xml"] = table,
        };

        using var bytes = new MemoryStream();
        using (var zip = new ZipArchive(bytes, ZipArchiveMode.Create, leaveOpen: true))
        {
            foreach (var (name, content) in parts)
            {
                using var writer = new StreamWriter(zip.CreateEntry(name).Open(), new UTF8Encoding(false));
                writer.Write(content);
            }
        }

        return bytes.ToArray();
    }

    /// <summary>
    ///     Returns the invented statement of November 2026 used across the tests: the energy bill paid twice, an
    ///     elevator bill with a part inside, and a water bill of October recorded in November.
    /// </summary>
    public static byte[] November(string? account = "Residencial", bool shared = false) => Statement(account,
    [
        Line(new(2026, 11, 3), "Saldo anterior", null),
        Line(new(2026, 11, 5), "Cotas condominiais 11/2026", null, competence: "11/2026", credit: 98_450.00m),
        Line(new(2026, 11, 6), "Energia elétrica 11/2026", 8_412.37m, "CEEE Equatorial", "11/2026"),
        Line(new(2026, 11, 9), "Manutenção mensal do elevador e troca de peça do freio", 3_980.00m, "Elevadores Atlântida", "11/2026"),
        Line(new(2026, 11, 12), "Água e esgoto 10/2026", 6_120.90m, "Corsan", "10/2026"),
        Line(new(2026, 11, 18), "Energia elétrica 11/2026", 8_412.37m, "CEEE Equatorial", "11/2026"),
        Line(new(2026, 11, 20), "Limpeza das áreas comuns", 4_300.00m, "Limpa Tudo Serviços", "11/2026"),
        Line(new(2026, 11, 27), "Folha de pagamento 11/2026", 21_870.45m, null, "11/2026"),
    ], closing: 152_340.18m, reserve: 87_900.00m, events: 12_450.00m, delinquency: 9_876.54m, shared: shared);
}
