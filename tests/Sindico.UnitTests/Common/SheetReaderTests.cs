using System.IO.Compression;
using System.Text;
using Sindico.Common.Files;
using Sindico.UnitTests.Support;

namespace Sindico.UnitTests.Common;

public class SheetReaderTests
{
    private static IReadOnlyList<Sheet>? Read(byte[] workbook)
    {
        using var stream = new MemoryStream(workbook);
        return SheetReader.ReadXlsx(stream);
    }

    private static byte[] Zip(params (string Path, string Content)[] parts)
    {
        using var buffer = new MemoryStream();
        using (var zip = new ZipArchive(buffer, ZipArchiveMode.Create, leaveOpen: true))
        {
            foreach (var (path, content) in parts)
            {
                using var writer = new StreamWriter(zip.CreateEntry(path).Open());
                writer.Write(content);
            }
        }

        return buffer.ToArray();
    }

    private const string Main = "xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"";
    private const string OneSheet = $"<workbook {Main} xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\"><sheets><sheet name=\" Lista \" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>";
    private const string OneRelation = "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Target=\"worksheets/sheet1.xml\"/></Relationships>";

    private static byte[] Workbook(string sheetData, string? strings = null, string relation = OneRelation, string sheetPath = "xl/worksheets/sheet1.xml") =>
        Zip(("xl/workbook.xml", OneSheet), ("xl/_rels/workbook.xml.rels", relation),
            ("xl/sharedStrings.xml", strings ?? $"<sst {Main}/>"), (sheetPath, $"<worksheet {Main}><sheetData>{sheetData}</sheetData></worksheet>"));

    [Fact]
    public void A_workbook_is_read_sheet_by_sheet_in_order_with_numbers_as_text()
    {
        var sheets = Read(RosterSample.Workbook(
            ("Residencial", [["Unidade", "Nome"], ["101", "Ana Almeida"], ["102", ""]]),
            ("Vazia", []),
            ("Comercial", [["Unidade"], ["LOJA 1"]])))!;

        Assert.Equal(["Residencial", "Comercial"], sheets.Select(s => s.Name));
        Assert.Equal([["Unidade", "Nome"], ["101", "Ana Almeida"], ["102"]], sheets[0].Rows);
        Assert.Equal([["Unidade"], ["LOJA 1"]], sheets[1].Rows);
    }

    [Fact]
    public void Cells_are_placed_by_their_reference_and_every_kind_of_value_is_read()
    {
        var strings = $"<sst {Main}><si><t>Nome</t></si><si><r><t>Ana </t></r><r><t>Almeida</t></r><rPh><t>guia</t></rPh></si></sst>";
        var data = """
            <row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>Celular</t></is></c><c r="CA1" t="s"><v>0</v></c></row>
            <row r="2"><c r="B2" t="s"><v>1</v></c><c r="C2"><v>5.1999990001E10</v></c><c r="D2" t="str"><v>  dois   espaços </v></c><c r="E2" t="b"><v>1</v></c></row>
            <row r="3"><c r="A3" t="s"><v>99</v></c><c r="B3" t="inlineStr"/><c r="C3" t="s"><v>x</v></c></row>
            <row r="4"><c><v>1.50</v></c><c><v>não é número</v></c><c r="A4"><v>7</v></c></row>
            """;

        var sheet = Assert.Single(Read(Workbook(data, strings))!);

        Assert.Equal("Lista", sheet.Name);
        Assert.Equal(["Nome", "", "Celular"], sheet.Rows[0]);
        Assert.Equal(["", "Ana Almeida", "51999990001", "dois espaços", "1"], sheet.Rows[1]);
        Assert.Equal(["7", "não é número"], sheet.Rows[2]);
        Assert.Equal(3, sheet.Rows.Count);
    }

    [Fact]
    public void A_sheet_is_found_by_an_absolute_target_and_a_sheet_without_relation_is_skipped()
    {
        var absolute = OneRelation.Replace("worksheets/sheet1.xml", "/xl/outra/planilha.xml");
        var row = "<row><c t=\"inlineStr\"><is><t>101</t></is></c></row>";

        Assert.Equal("101", Assert.Single(Read(Workbook(row, relation: absolute, sheetPath: "xl/outra/planilha.xml"))!).Rows[0][0]);
        Assert.Empty(Read(Workbook(row, relation: OneRelation.Replace("rId1", "rId9")))!);
        Assert.Empty(Read(Workbook(row, sheetPath: "xl/worksheets/sumiu.xml"))!);
    }

    [Fact]
    public void Sizes_are_capped()
    {
        var long_ = new string('a', SheetReader.MaxCellLength + 50);
        var rows = string.Concat(Enumerable.Range(1, SheetReader.MaxRows + 5).Select(r => $"<row r=\"{r}\"><c r=\"A{r}\"><v>{r}</v></c></row>"));
        var wide = $"<row r=\"1\"><c r=\"A1\" t=\"inlineStr\"><is><t>{long_}</t></is></c><c r=\"ZZZZZZ1\"><v>1</v></c><c r=\"{Letters(SheetReader.MaxColumns)}1\"><v>2</v></c></row>";

        Assert.Equal(SheetReader.MaxRows, Assert.Single(Read(Workbook(rows))!).Rows.Count);
        var row = Assert.Single(Assert.Single(Read(Workbook(wide))!).Rows);
        Assert.Equal(SheetReader.MaxCellLength, Assert.Single(row).Length);
    }

    private static string Letters(int column) => column < 26 ? ((char)('A' + column)).ToString() : Letters(column / 26 - 1) + (char)('A' + column % 26);

    [Fact]
    public void What_is_not_a_workbook_is_nothing()
    {
        Assert.Null(Read(Encoding.UTF8.GetBytes("Unidade;Nome")));
        Assert.Null(Read(Zip(("outra/coisa.txt", "oi"))));
        Assert.Null(Read(Zip(("xl/workbook.xml", "<workbook"))));
    }

    [Fact]
    public void File_kinds_are_told_by_the_first_bytes()
    {
        Assert.True(SheetReader.LooksLikeXlsx(RosterSample.Xlsx().AsSpan(0, 8)));
        Assert.False(SheetReader.LooksLikeXlsx("Unidade"u8));
        Assert.True(SheetReader.LooksLikeOldExcel([0xD0, 0xCF, 0x11, 0xE0, 0xA1]));
        Assert.False(SheetReader.LooksLikeOldExcel(RosterSample.Xlsx().AsSpan(0, 8)));
    }

    [Theory]
    [InlineData("Unidade;Nome\r\n101;Ana\r\n", ';')]
    [InlineData("Unidade,Nome\n101,Ana", ',')]
    [InlineData("Unidade\tNome\n101\tAna\n", '\t')]
    public void A_csv_is_read_with_the_delimiter_it_uses(string text, char delimiter)
    {
        var sheet = SheetReader.ReadCsv(text);

        Assert.Equal("", sheet.Name);
        Assert.Equal([["Unidade", "Nome"], ["101", "Ana"]], sheet.Rows);
        Assert.Contains(delimiter, text);
    }

    [Fact]
    public void A_quoted_cell_keeps_delimiters_line_breaks_and_quotes_and_empty_rows_are_left_out()
    {
        var sheet = SheetReader.ReadCsv("Unidade;Nome;Obs\r\n\r\n;;\r\n101;\"Silva; Ana \"\"Aninha\"\"\";\"duas\nlinhas\"\r\n102;sem \"aspas\" no meio;;;\r\n");

        Assert.Equal([["Unidade", "Nome", "Obs"], ["101", "Silva; Ana \"Aninha\"", "duas linhas"], ["102", "sem \"aspas\" no meio"]], sheet.Rows);
    }

    [Fact]
    public void A_csv_is_capped_in_rows_and_columns()
    {
        var wide = string.Join(';', Enumerable.Range(1, SheetReader.MaxColumns + 10));
        var tall = string.Concat(Enumerable.Range(1, SheetReader.MaxRows + 10).Select(i => $"{i};x\n"));

        Assert.Equal(SheetReader.MaxColumns, Assert.Single(SheetReader.ReadCsv(wide + ";\n").Rows).Count);
        Assert.Equal(SheetReader.MaxRows, SheetReader.ReadCsv(tall).Rows.Count);
    }

    [Fact]
    public void Text_is_read_as_utf8_and_falls_back_to_latin1()
    {
        Assert.Equal("João;é", SheetReader.Decode([0xEF, 0xBB, 0xBF, .. Encoding.UTF8.GetBytes("João;é")]));
        Assert.Equal("João", SheetReader.Decode(Encoding.Latin1.GetBytes("João")));
    }

    [Fact]
    public void A_workbook_with_parts_missing_is_read_as_far_as_it_goes_and_the_stream_stays_open()
    {
        const string row = "<row><c t=\"inlineStr\"><is><t>101</t></is></c></row>";
        var sheet = ("xl/worksheets/sheet1.xml", $"<worksheet {Main}><sheetData>{row}</sheetData></worksheet>");
        using var stream = new MemoryStream(Zip(("xl/workbook.xml", OneSheet), ("xl/_rels/workbook.xml.rels", OneRelation), sheet));

        // Without the table of shared texts, the cells that carry their own text are still read.
        Assert.Equal("101", Assert.Single(SheetReader.ReadXlsx(stream)!).Rows[0][0]);
        Assert.True(stream.CanRead);
        Assert.Empty(Read(Zip(("xl/workbook.xml", OneSheet), sheet))!);
        Assert.Empty(Read(Zip(("xl/workbook.xml", $"<workbook {Main}/>"), ("xl/_rels/workbook.xml.rels", OneRelation), sheet))!);
    }

    [Fact]
    public void Odd_cells_are_read_without_breaking()
    {
        var strings = $"<sst {Main}><si><t>Nome</t></si><si><t>Ana</t></si></sst>";
        var data = """
            <row r="1"><c r="A1" t="s"><v>1</v></c><c r="B1" t="s"><v>2</v></c><c r="C1" t="str"><v>1.50</v></c><c r="D1" t="e"><v>#N/A</v></c></row>
            <row r="2"><c r="2"><v>7</v></c><c r="9"><v>8</v></c></row>
            """;

        var sheet = Assert.Single(Read(Workbook(data, strings))!);

        // A text index one past the table is empty; the result of a formula keeps its text as written.
        Assert.Equal(["Ana", "", "1.50", "#N/A"], sheet.Rows[0]);
        // A reference without letters places the cell after the one before.
        Assert.Equal(["7", "8"], sheet.Rows[1]);
    }

    [Fact]
    public void A_quoted_cell_at_the_very_end_and_an_empty_quoted_cell_are_read()
    {
        Assert.Equal([["101", "Ana"]], SheetReader.ReadCsv("101;\"Ana\"").Rows);
        Assert.Equal([["101", "", "Ana"]], SheetReader.ReadCsv("101;\"\";Ana\n").Rows);
    }
}
