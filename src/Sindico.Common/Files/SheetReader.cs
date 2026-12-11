using System.Globalization;
using System.IO.Compression;
using System.Text;
using System.Xml;
using System.Xml.Linq;

namespace Sindico.Common.Files;

/// <summary>
///     Represents one sheet of a spreadsheet as rows of text.
/// </summary>
/// <param name="Name">The name of the sheet, or an empty text in a file that has no sheets, such as a CSV.</param>
/// <param name="Rows">The rows that have at least one filled cell, each as its cells from the first column on.</param>
public sealed record Sheet(string Name, IReadOnlyList<IReadOnlyList<string>> Rows);

/// <summary>
///     Reads spreadsheets sent by the management team as plain rows of text.
/// </summary>
/// <remarks>
///     Reads the Excel format in use since 2007 (<c>.xlsx</c>) and delimited text (<c>.csv</c>). The older Excel
///     format (<c>.xls</c>) is recognized only to be refused. Formulas are read by their last calculated value.
///     Sizes are capped, so a file made to exhaust the server is cut instead of read whole.
/// </remarks>
public static class SheetReader
{
    public const int MaxRows = 5000;
    public const int MaxColumns = 60;
    public const int MaxCellLength = 500;

    /// <summary>
    ///     The most bytes one part of a workbook may take once unpacked.
    /// </summary>
    public const long MaxPartSize = 60 * 1024 * 1024;

    private static readonly XNamespace Main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    private static readonly XNamespace Relations = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    private static readonly XNamespace Package = "http://schemas.openxmlformats.org/package/2006/relationships";

    /// <summary>
    ///     Returns whether the first bytes are those of a zip file, which is what a <c>.xlsx</c> is.
    /// </summary>
    public static bool LooksLikeXlsx(ReadOnlySpan<byte> header) => header.StartsWith((ReadOnlySpan<byte>)[0x50, 0x4B, 0x03, 0x04]);

    /// <summary>
    ///     Returns whether the first bytes are those of the Excel format older than 2007.
    /// </summary>
    public static bool LooksLikeOldExcel(ReadOnlySpan<byte> header) => header.StartsWith((ReadOnlySpan<byte>)[0xD0, 0xCF, 0x11, 0xE0]);

    /// <summary>
    ///     Returns the sheets of a <c>.xlsx</c> file in the order of the workbook, or <see langword="null" /> when the
    ///     content is not a workbook.
    /// </summary>
    public static IReadOnlyList<Sheet>? ReadXlsx(Stream content)
    {
        try
        {
            using var zip = new ZipArchive(content, ZipArchiveMode.Read, leaveOpen: true);
            var workbook = Load(zip, "xl/workbook.xml");
            if (workbook is null) return null;

            var strings = SharedStrings(Load(zip, "xl/sharedStrings.xml"));
            var targets = (Load(zip, "xl/_rels/workbook.xml.rels")?.Root?.Elements(Package + "Relationship") ?? [])
                .ToDictionary(r => (string?)r.Attribute("Id") ?? "", r => (string?)r.Attribute("Target") ?? "");

            List<Sheet> sheets = [];
            foreach (var sheet in workbook.Root?.Element(Main + "sheets")?.Elements(Main + "sheet") ?? [])
            {
                if (!targets.TryGetValue((string?)sheet.Attribute(Relations + "id") ?? "", out var target)) continue;
                var path = target.StartsWith('/') ? target.TrimStart('/') : "xl/" + target;
                var rows = Rows(Load(zip, path), strings);
                if (rows.Count > 0) sheets.Add(new Sheet(((string?)sheet.Attribute("name") ?? "").Trim(), rows));
            }

            return sheets;
        }
        catch (Exception e) when (e is InvalidDataException or XmlException or NotSupportedException)
        {
            return null;
        }
    }

    /// <summary>
    ///     Returns the rows of a delimited text, with the delimiter taken from the first lines: semicolon, comma or tab.
    /// </summary>
    /// <remarks>
    ///     A cell between double quotes may hold the delimiter and line breaks; a doubled quote inside it is one quote.
    /// </remarks>
    public static Sheet ReadCsv(string text)
    {
        var delimiter = Delimiter(text);
        List<IReadOnlyList<string>> rows = [];
        List<string> row = [];
        var cell = new StringBuilder();
        var quoted = false;

        void EndCell()
        {
            if (row.Count < MaxColumns) row.Add(Clean(cell.ToString()));
            cell.Clear();
        }

        void EndRow()
        {
            EndCell();
            if (row.Any(c => c.Length > 0) && rows.Count < MaxRows) rows.Add(Trimmed(row));
            row = [];
        }

        for (var i = 0; i < text.Length; i++)
        {
            var c = text[i];
            if (quoted)
            {
                if (c != '"') cell.Append(c);
                else if (i + 1 < text.Length && text[i + 1] == '"') { cell.Append('"'); i++; }
                else quoted = false;
            }
            else if (c == '"' && cell.Length == 0) quoted = true;
            else if (c == delimiter) EndCell();
            else if (c == '\n') EndRow();
            else if (c != '\r') cell.Append(c);
        }

        EndRow();
        return new Sheet("", rows);
    }

    /// <summary>
    ///     Returns the text of a file, read as UTF-8 and, when the bytes are not valid UTF-8, as Windows Latin 1, which
    ///     is how Excel in Portuguese saves a CSV.
    /// </summary>
    public static string Decode(byte[] content)
    {
        try
        {
            return new UTF8Encoding(encoderShouldEmitUTF8Identifier: false, throwOnInvalidBytes: true).GetString(content).TrimStart('﻿');
        }
        catch (DecoderFallbackException)
        {
            return Encoding.Latin1.GetString(content);
        }
    }

    private static char Delimiter(string text)
    {
        var sample = text.Length <= 4000 ? text : text[..4000];
        char[] candidates = [';', '\t', ','];
        return candidates.MaxBy(c => sample.Count(x => x == c));
    }

    private static XDocument? Load(ZipArchive zip, string path)
    {
        var entry = zip.GetEntry(path);
        if (entry is null || entry.Length > MaxPartSize) return null;
        using var stream = entry.Open();
        using var reader = XmlReader.Create(stream, new XmlReaderSettings { DtdProcessing = DtdProcessing.Prohibit, XmlResolver = null });
        return XDocument.Load(reader);
    }

    private static List<string> SharedStrings(XDocument? document) =>
        [.. (document?.Root?.Elements(Main + "si") ?? []).Select(Text)];

    /// <summary>
    ///     Returns the text of a string item, joining its formatted runs and leaving out the phonetic guides.
    /// </summary>
    private static string Text(XElement item) =>
        string.Concat(item.Descendants(Main + "t").Where(t => t.Ancestors(Main + "rPh").FirstOrDefault() is null).Select(t => t.Value));

    private static List<IReadOnlyList<string>> Rows(XDocument? sheet, List<string> strings)
    {
        List<IReadOnlyList<string>> rows = [];
        foreach (var row in sheet?.Root?.Element(Main + "sheetData")?.Elements(Main + "row") ?? [])
        {
            if (rows.Count >= MaxRows) break;
            List<string> cells = [];
            foreach (var cell in row.Elements(Main + "c"))
            {
                var column = Column((string?)cell.Attribute("r")) ?? cells.Count;
                if (column >= MaxColumns) continue;
                while (cells.Count < column) cells.Add("");
                var value = Clean(Value(cell, strings));
                if (cells.Count == column) cells.Add(value);
                else cells[column] = value;
            }

            if (cells.Any(c => c.Length > 0)) rows.Add(Trimmed(cells));
        }

        return rows;
    }

    private static string Value(XElement cell, List<string> strings)
    {
        var raw = cell.Element(Main + "v")?.Value ?? "";
        switch ((string?)cell.Attribute("t"))
        {
            case "s":
                return int.TryParse(raw, NumberStyles.None, CultureInfo.InvariantCulture, out var index) && index < strings.Count ? strings[index] : "";
            case "inlineStr":
                return cell.Element(Main + "is") is { } inline ? Text(inline) : "";
            case "str" or "e" or "b":
                return raw;
            default:
                // A phone or a unit typed as a number is stored as a number, sometimes in scientific notation.
                return decimal.TryParse(raw, NumberStyles.Float, CultureInfo.InvariantCulture, out var number)
                    ? number.ToString("0.############", CultureInfo.InvariantCulture)
                    : raw;
        }
    }

    /// <summary>
    ///     Returns the zero-based column of a cell reference such as <c>C7</c>, or <see langword="null" /> without one.
    /// </summary>
    private static int? Column(string? reference)
    {
        if (string.IsNullOrEmpty(reference)) return null;
        var column = 0;
        foreach (var c in reference.TakeWhile(char.IsAsciiLetter))
        {
            column = column * 26 + (char.ToUpperInvariant(c) - 'A' + 1);
            if (column > 20000) return MaxColumns;
        }

        return column == 0 ? null : column - 1;
    }

    private static string Clean(string value)
    {
        var text = string.Join(' ', value.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
        return text.Length <= MaxCellLength ? text : text[..MaxCellLength];
    }

    private static List<string> Trimmed(List<string> cells)
    {
        var last = cells.FindLastIndex(c => c.Length > 0);
        return cells[..(last + 1)];
    }
}
