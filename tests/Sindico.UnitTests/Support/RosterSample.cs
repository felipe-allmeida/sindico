using System.Globalization;
using System.IO.Compression;
using System.Security;
using System.Text;

namespace Sindico.UnitTests.Support;

/// <summary>
///     Builds an invented roster of a residential building with 132 units, as a management company would export it.
/// </summary>
/// <remarks>
///     Every name, e-mail and phone is made up; the e-mails use a domain that does not exist. No real roster of any
///     building is kept in the repository.
/// </remarks>
public static class RosterSample
{
    public const int Floors = 12;
    public const int UnitsPerFloor = 11;
    public const int Units = Floors * UnitsPerFloor;

    /// <summary>
    ///     The number of units the short-stay operator of the sample runs.
    /// </summary>
    public const int OperatorUnits = 7;

    public const string OperatorEmail = "reservas@temporadasul.exemplo.test";

    public static readonly string[] Titles = ["Unidade", "Nome", "Papel", "E-mail", "Celular"];

    private static readonly string[] First = ["Ana", "Bruno", "Carla", "Diego", "Elisa", "Fabio", "Gabriela", "Heitor", "Isabela", "Jonas", "Karen", "Lucas", "Marina"];
    private static readonly string[] Last = ["Almeida", "Barros", "Cardoso", "Dutra", "Esteves", "Farias", "Guimaraes", "Haas", "Ibarra", "Jardim", "Klein"];

    /// <summary>
    ///     Returns the rows of the sample, without the titles: unit, name, role, e-mail and phone.
    /// </summary>
    /// <remarks>
    ///     The second floor has seven units run by one operator. On even floors the last unit is empty. On odd
    ///     floors the tenth unit has a person without e-mail. Unit 301 has an owner and a tenant.
    /// </remarks>
    public static List<string[]> Rows()
    {
        List<string[]> rows = [];
        for (var floor = 1; floor <= Floors; floor++)
        {
            for (var n = 1; n <= UnitsPerFloor; n++)
            {
                var unit = (floor * 100 + n).ToString(CultureInfo.InvariantCulture);
                var index = (floor - 1) * UnitsPerFloor + n;
                var name = $"{First[index % First.Length]} {Last[index % Last.Length]}";
                var email = $"{name.ToLowerInvariant().Replace(' ', '.')}.{unit}@exemplo.test";
                var phone = $"(51) 9{floor:00}{n:00}-{index:0000}";

                if (floor == 2 && n <= OperatorUnits) rows.Add([unit, "Temporada Sul Hospedagens", "Operador de temporada", OperatorEmail, "(51) 99000-0001"]);
                else if (floor % 2 == 0 && n == UnitsPerFloor) rows.Add([unit, "", "", "", ""]);
                else if (floor % 2 == 1 && n == UnitsPerFloor - 1) rows.Add([unit, name, "Proprietário", "", phone]);
                else rows.Add([unit, name, index % 5 == 0 ? "Inquilino" : "Proprietário", email, phone]);

                if (unit == "301") rows.Add([unit, "Olga Prates", "Inquilina", "olga.prates@exemplo.test", "(51) 99000-0301"]);
            }
        }

        return rows;
    }

    /// <summary>
    ///     Returns the sample as a CSV with semicolons, the way Excel in Portuguese saves it.
    /// </summary>
    public static string Csv() => Csv([Titles, .. Rows()]);

    public static string Csv(IEnumerable<string[]> rows) => string.Join("\r\n", rows.Select(r => string.Join(';', r))) + "\r\n";

    /// <summary>
    ///     Returns the sample as an Excel workbook with one sheet.
    /// </summary>
    public static byte[] Xlsx() => Workbook(("Residencial", [Titles, .. Rows()]));

    /// <summary>
    ///     Returns a workbook with the sheets given, in order.
    /// </summary>
    /// <remarks>
    ///     Texts go to the shared table, as Excel writes them. A cell made only of digits is written as a number.
    /// </remarks>
    public static byte[] Workbook(params (string Name, string[][] Rows)[] sheets)
    {
        const string main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
        List<string> strings = [];
        using var buffer = new MemoryStream();
        using (var zip = new ZipArchive(buffer, ZipArchiveMode.Create, leaveOpen: true))
        {
            var workbook = new StringBuilder($"<?xml version=\"1.0\" encoding=\"UTF-8\"?><workbook xmlns=\"{main}\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\"><sheets>");
            var relations = new StringBuilder("<?xml version=\"1.0\" encoding=\"UTF-8\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">");
            for (var s = 0; s < sheets.Length; s++)
            {
                workbook.Append(CultureInfo.InvariantCulture, $"<sheet name=\"{SecurityElement.Escape(sheets[s].Name)}\" sheetId=\"{s + 1}\" r:id=\"rId{s + 1}\"/>");
                relations.Append(CultureInfo.InvariantCulture, $"<Relationship Id=\"rId{s + 1}\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet{s + 1}.xml\"/>");

                var sheet = new StringBuilder($"<?xml version=\"1.0\" encoding=\"UTF-8\"?><worksheet xmlns=\"{main}\"><sheetData>");
                for (var r = 0; r < sheets[s].Rows.Length; r++)
                {
                    sheet.Append(CultureInfo.InvariantCulture, $"<row r=\"{r + 1}\">");
                    for (var c = 0; c < sheets[s].Rows[r].Length; c++)
                    {
                        var value = sheets[s].Rows[r][c];
                        var at = $"{(char)('A' + c)}{r + 1}";
                        if (value.Length == 0) continue;
                        if (value.All(char.IsAsciiDigit)) sheet.Append(CultureInfo.InvariantCulture, $"<c r=\"{at}\"><v>{value}</v></c>");
                        else
                        {
                            if (!strings.Contains(value)) strings.Add(value);
                            sheet.Append(CultureInfo.InvariantCulture, $"<c r=\"{at}\" t=\"s\"><v>{strings.IndexOf(value)}</v></c>");
                        }
                    }

                    sheet.Append("</row>");
                }

                Write(zip, $"xl/worksheets/sheet{s + 1}.xml", sheet.Append("</sheetData></worksheet>").ToString());
            }

            Write(zip, "xl/workbook.xml", workbook.Append("</sheets></workbook>").ToString());
            Write(zip, "xl/_rels/workbook.xml.rels", relations.Append("</Relationships>").ToString());
            Write(zip, "xl/sharedStrings.xml", $"<?xml version=\"1.0\" encoding=\"UTF-8\"?><sst xmlns=\"{main}\">{string.Concat(strings.Select(t => $"<si><t>{SecurityElement.Escape(t)}</t></si>"))}</sst>");
        }

        return buffer.ToArray();
    }

    private static void Write(ZipArchive zip, string path, string content)
    {
        using var writer = new StreamWriter(zip.CreateEntry(path).Open(), new UTF8Encoding(false));
        writer.Write(content);
    }
}
