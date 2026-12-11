using System.Globalization;
using System.IO.Compression;
using System.Security;
using System.Text;

namespace Sindico.UnitTests.Support;

/// <summary>
///     Represents one line of an invented statement in the layout of the administrator.
/// </summary>
/// <param name="Day">The day of the month.</param>
/// <param name="Heading">The heading the administrator sums the line under, which opens its description.</param>
/// <param name="Rest">What follows the heading in the description.</param>
/// <param name="Debit">The amount that went out, if any.</param>
/// <param name="Credit">The amount that came in, if any.</param>
public sealed record AdminLine(int Day, string Heading, string Rest, decimal? Debit = null, decimal? Credit = null)
{
    public string Description => (Heading + " " + Rest).Trim();
}

/// <summary>
///     Builds invented statements in the two layouts the administrator of the pilot building exports: the Excel
///     workbook of its panel and the PDF it closes each month.
/// </summary>
/// <remarks>
///     Buildings, suppliers, units and amounts are all made up. No real statement is kept in the repository.
/// </remarks>
public static class AdministratorFiles
{
    public const string Condo = "EDIFÍCIO EXEMPLO - RESIDENCIAL  (JARDIM DAS";

    private static string Money(decimal value) => value.ToString("0.00", CultureInfo.InvariantCulture);

    private static string Brazilian(decimal value) =>
        value.ToString("#,##0.00", CultureInfo.InvariantCulture).Replace(',', '_').Replace('.', ',').Replace('_', '.');

    private static IEnumerable<(string Heading, decimal Total)> Summary(IEnumerable<AdminLine> lines, Func<AdminLine, decimal?> amount) =>
        lines.Where(l => amount(l) is not null).GroupBy(l => l.Heading, StringComparer.Ordinal).OrderBy(g => g.Key, StringComparer.Ordinal)
            .Select(g => (g.Key, g.Sum(l => amount(l)!.Value)));

    /// <summary>
    ///     Returns the workbook the panel exports for one book of one account in one month.
    /// </summary>
    /// <param name="month">The first day of the month.</param>
    /// <param name="opening">The balance brought from the month before.</param>
    /// <param name="lines">The lines, in the order of the file.</param>
    /// <param name="book">The name of the book: "CONTA CORRENTE" or "FUNDO DE RESERVA".</param>
    /// <param name="late">The total of late fees owed; without it the workbook has no sheet of payment slips.</param>
    /// <param name="condo">The name of the account.</param>
    /// <param name="declaredDebit">The total of debits the file declares, when it should differ from the sum.</param>
    public static byte[] Panel(
        DateOnly month, decimal opening, IReadOnlyList<AdminLine> lines, string book = "CONTA CORRENTE", decimal? late = null,
        string condo = Condo, decimal? declaredDebit = null)
    {
        lines = [.. lines.OrderBy(l => l.Day)];
        string Day(int day) => new DateOnly(month.Year, month.Month, day).ToString("dd/MM/yy", CultureInfo.InvariantCulture);
        object? Number(decimal? value) => value is { } v ? new Num(Money(v)) : new Num("");

        var entries = new List<object?[]> { new object?[] { "Data", "Descrição", "Débito", "Crédito", "Saldo", "Número" } };
        var balance = opening;
        entries.Add([Day(1), "SALDO MES ANTERIOR", Number(opening < 0 ? -opening : null), Number(opening >= 0 ? opening : null), Number(opening), ""]);
        var number = 270_000_000;
        foreach (var line in lines)
        {
            balance += (line.Credit ?? 0) - (line.Debit ?? 0);
            entries.Add([Day(line.Day), line.Description, Number(line.Debit), Number(line.Credit), Number(balance), line.Debit is null ? "" : (++number).ToString(CultureInfo.InvariantCulture)]);
        }

        entries.Add(["", "TOTAL", Number(declaredDebit ?? lines.Sum(l => l.Debit ?? 0)), Number(lines.Sum(l => l.Credit ?? 0)), Number(null), ""]);
        entries.Add(["", "SALDO FINAL", Number(balance < 0 ? -balance : null), Number(balance >= 0 ? balance : null), Number(null), ""]);

        var expenses = new List<object?[]> { new object?[] { "Descrição", "Débito" } };
        expenses.AddRange(Summary(lines, l => l.Debit).Select(s => new object?[] { s.Heading, Number(s.Total) }));
        expenses.Add(["TOTAL DE TAXAS", Number(lines.Sum(l => l.Debit ?? 0))]);
        var incomes = new List<object?[]> { new object?[] { "Descrição", "Crédito" } };
        incomes.AddRange(Summary(lines, l => l.Credit).Select(s => new object?[] { s.Heading, Number(s.Total) }));
        incomes.Add(["TOTAL DE TAXAS", Number(lines.Sum(l => l.Credit ?? 0))]);

        var sheets = new List<(string, List<object?[]>)>
        {
            ("Informações gerais",
            [
                ["Usuário", "PESSOA INVENTADA DA SILVA"], ["Nome do condomínio", condo], ["Nome do bloco", book], ["Código do bloco", "CC"],
                ["Data de processamento", month.AddMonths(1).AddDays(8).ToString("dd/MM/yyyy", CultureInfo.InvariantCulture) + " 21:24"],
                ["Competência", month.ToString("MM/yyyy", CultureInfo.InvariantCulture)],
            ]),
            ("Lançamentos", entries), ("Resumo das despesas", expenses), ("Resumo de receitas", incomes),
        };
        if (late is { } owed)
        {
            sheets.Add(("Controle",
            [
                ["Quantidade", "Descrição", "Total", "Percentual"], ["6", "Doc´s Emitidos", "3000.00", ""], ["5", "Doc´s Pagos", "2500.00", ""],
                ["1", "Doc´s em Aberto", "500.00", "     16,00 %"], ["2", "Total de Inadimplência", Money(owed), ""],
            ]));
        }

        return Workbook(sheets);
    }

    private sealed record Num(string Value);

    /// <summary>
    ///     Returns a workbook with the sheets given, written the way the panel writes it: prefixed elements, texts
    ///     inside each cell and absolute targets.
    /// </summary>
    public static byte[] Workbook(IReadOnlyList<(string Name, List<object?[]> Rows)> sheets)
    {
        const string main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
        var parts = new Dictionary<string, string>
        {
            ["[Content_Types].xml"] = "<?xml version=\"1.0\" encoding=\"utf-8\"?><Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/><Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/></Types>",
            ["_rels/.rels"] = "<?xml version=\"1.0\" encoding=\"utf-8\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"/xl/workbook.xml\" Id=\"R1\"/></Relationships>",
        };
        StringBuilder book = new($"<?xml version=\"1.0\" encoding=\"utf-8\"?><x:workbook xmlns:x=\"{main}\"><x:sheets>"),
            rels = new("<?xml version=\"1.0\" encoding=\"utf-8\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">");
        for (var s = 0; s < sheets.Count; s++)
        {
            var id = $"Rsheet{s + 1}";
            book.Append(CultureInfo.InvariantCulture, $"<x:sheet name=\"{SecurityElement.Escape(sheets[s].Name)}\" sheetId=\"{s + 1}\" r:id=\"{id}\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\"/>");
            rels.Append(CultureInfo.InvariantCulture, $"<Relationship Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"/xl/worksheets/sheet{s + 1}.xml\" Id=\"{id}\"/>");

            var sheet = new StringBuilder($"<?xml version=\"1.0\" encoding=\"utf-8\"?><x:worksheet xmlns:x=\"{main}\"><x:sheetData>");
            for (var r = 0; r < sheets[s].Rows.Count; r++)
            {
                sheet.Append(CultureInfo.InvariantCulture, $"<x:row r=\"{r + 1}\">");
                var row = sheets[s].Rows[r];
                for (var c = 0; c < row.Length; c++)
                {
                    var (type, value) = row[c] is Num n ? ("n", n.Value) : ("str", (string?)row[c] ?? "");
                    sheet.Append(CultureInfo.InvariantCulture, $"<x:c r=\"{(char)('A' + c)}{r + 1}\" t=\"{type}\"><x:v>{SecurityElement.Escape(value)}</x:v></x:c>");
                }

                sheet.Append("</x:row>");
            }

            parts[$"xl/worksheets/sheet{s + 1}.xml"] = sheet.Append("</x:sheetData></x:worksheet>").ToString();
        }

        parts["xl/workbook.xml"] = book.Append("</x:sheets></x:workbook>").ToString();
        parts["xl/_rels/workbook.xml.rels"] = rels.Append("</Relationships>").ToString();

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
    ///     Returns the PDF the administrator closes for one account in one month.
    /// </summary>
    /// <param name="title">The name of the account, as the title shows it.</param>
    /// <param name="month">The first day of the month.</param>
    /// <param name="opening">The balance brought from the month before, or nothing to leave that line out.</param>
    /// <param name="lines">The lines. A description over 48 characters wraps to a second line, as in the real file.</param>
    /// <param name="open">The total of the payment slips still open.</param>
    /// <param name="breakAfter">After how many lines the table breaks to a new page; the rest always goes to a new page.</param>
    public static byte[] Balance(string title, DateOnly month, decimal? opening, IReadOnlyList<AdminLine> lines, decimal open = 0, int? breakAfter = null)
    {
        const int date = 45, text = 100, debit = 420, credit = 480, balance = 530;
        lines = [.. lines.OrderBy(l => l.Day)];
        var pages = new List<List<(int X, int Y, string Text)>>();
        List<(int X, int Y, string Text)> page = [];
        var y = 0;

        void NewPage()
        {
            pages.Add(page = []);
            page.Add((45, 800, "28/02/2027 21:36"));
            page.Add((500, 800, "Página {n} de {N}"));
            y = 770;
        }

        void Line(params (int X, string Text)[] cells)
        {
            foreach (var (x, value) in cells) page.Add((x, y, value));
            y -= 20;
        }

        void Table(string name, params (int X, string Text)[] titles)
        {
            Line((45, name));
            Line(titles);
        }

        (int, string)[] Entries() => [(date, "Data"), (text, "Histórico"), (debit, "Débito"), (credit, "Crédito"), (balance, "Saldo")];
        string Reais(decimal value) => "R$ " + Brazilian(value);

        NewPage();
        Line((150, "EXTRATO " + title));
        Line((230, "COMPETÊNCIA: " + month.ToString("MM/yyyy", CultureInfo.InvariantCulture)));
        Line((60, "ASSESSOR"), (320, "SÍNDICO"));
        Line((60, "ASSESSORA INVENTADA"), (320, "ADM - SÍNDICA INVENTADA"));
        Table("Extrato: CONTA CORRENTE", Entries());

        var running = opening ?? 0;
        if (opening is { } start)
            Line((date, new DateOnly(month.Year, month.Month, 1).ToString("dd/MM/yy", CultureInfo.InvariantCulture)), (text, "SALDO MES ANTERIOR"),
                (start < 0 ? debit : credit, Reais(Math.Abs(start))), (balance, Reais(start)));

        for (var i = 0; i < lines.Count; i++)
        {
            if (i == breakAfter)
            {
                NewPage();
                Table("Extrato: CONTA CORRENTE", Entries());
            }

            var line = lines[i];
            running += (line.Credit ?? 0) - (line.Debit ?? 0);
            var description = line.Description;
            var cut = description.Length > 48 ? description.LastIndexOf(' ', 48) : -1;
            Line((date, new DateOnly(month.Year, month.Month, line.Day).ToString("dd/MM/yy", CultureInfo.InvariantCulture)),
                (text, cut > 0 ? description[..cut] : description),
                (line.Debit is not null ? debit : credit, Reais(line.Debit ?? line.Credit ?? 0)), (balance, Reais(running)));
            if (cut > 0)
            {
                y += 8;
                Line((text, description[(cut + 1)..]));
            }
        }

        Line((text, "TOTAL"), (debit, Reais(lines.Sum(l => l.Debit ?? 0))), (credit, Reais(lines.Sum(l => l.Credit ?? 0))));
        NewPage();
        Table("Extrato: CONTA CORRENTE", Entries());
        Line((text, "SALDO FINAL"), (running < 0 ? debit : credit, Reais(Math.Abs(running))));

        Table("Resumo de despesas", (45, "Histórico"), (balance, "Débito"));
        foreach (var (heading, total) in Summary(lines, l => l.Debit)) Line((45, heading), (balance, Reais(total)));
        Line((45, "TOTAL DE TAXAS"), (balance, Reais(lines.Sum(l => l.Debit ?? 0))));
        if (lines.Any(l => l.Credit is not null))
        {
            Table("Resumo de receitas", (45, "Histórico"), (balance, "Crédito"));
            foreach (var (heading, total) in Summary(lines, l => l.Credit)) Line((45, heading), (balance, Reais(total)));
            Line((45, "TOTAL DE TAXAS"), (balance, Reais(lines.Sum(l => l.Credit ?? 0))));
        }

        Table("Controle de DOCs", (60, "Qtde"), (100, "Descrição"), (460, "Total"), (510, "Percentual"));
        Line((70, "4"), (100, "Doc´s Emitidos"), (450, Reais(2000)));
        Line((70, "3"), (100, "Doc´s Pagos"), (450, Reais(2000 - open)));
        Line((70, "1"), (100, "Doc´s em Aberto"), (450, Reais(open)), (520, "25,00 %"));

        return Pdf([.. pages.Select((p, n) => p.Select(t => (t.X, t.Y,
            t.Text.Replace("{n}", (n + 1).ToString(CultureInfo.InvariantCulture), StringComparison.Ordinal)
                .Replace("{N}", pages.Count.ToString(CultureInfo.InvariantCulture), StringComparison.Ordinal))).ToList())]);
    }

    /// <summary>
    ///     Returns a PDF with each text drawn at its place, one list of texts per page.
    /// </summary>
    public static byte[] Pdf(IReadOnlyList<List<(int X, int Y, string Text)>> pages)
    {
        var latin = Encoding.Latin1;
        var objects = new List<byte[]>
        {
            latin.GetBytes("<< /Type /Catalog /Pages 2 0 R >>"),
            latin.GetBytes($"<< /Type /Pages /Kids [{string.Join(' ', pages.Select((_, i) => $"{4 + i * 2} 0 R"))}] /Count {pages.Count} >>"),
            latin.GetBytes("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"),
        };
        for (var i = 0; i < pages.Count; i++)
        {
            var content = new StringBuilder("BT /F1 9 Tf\n");
            foreach (var (x, y, text) in pages[i])
            {
                var escaped = text.Replace("\\", "\\\\", StringComparison.Ordinal).Replace("(", "\\(", StringComparison.Ordinal).Replace(")", "\\)", StringComparison.Ordinal);
                content.Append(CultureInfo.InvariantCulture, $"1 0 0 1 {x} {y} Tm ({escaped}) Tj\n");
            }

            var stream = latin.GetBytes(content.Append("ET").ToString());
            objects.Add(latin.GetBytes($"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents {5 + i * 2} 0 R >>"));
            objects.Add([.. latin.GetBytes($"<< /Length {stream.Length} >>\nstream\n"), .. stream, .. latin.GetBytes("\nendstream")]);
        }

        using var pdf = new MemoryStream();
        void Write(string text) => pdf.Write(latin.GetBytes(text));
        Write("%PDF-1.4\n");
        var offsets = new List<long>();
        for (var i = 0; i < objects.Count; i++)
        {
            offsets.Add(pdf.Position);
            Write($"{i + 1} 0 obj\n");
            pdf.Write(objects[i]);
            Write("\nendobj\n");
        }

        var xref = pdf.Position;
        Write($"xref\n0 {objects.Count + 1}\n0000000000 65535 f \n");
        foreach (var offset in offsets) Write(offset.ToString("D10", CultureInfo.InvariantCulture) + " 00000 n \n");
        Write($"trailer\n<< /Size {objects.Count + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n");
        return pdf.ToArray();
    }

    private static AdminLine Fee(int day, int unit, decimal amount, string month, string heading = "CONDOMINIO") =>
        new(day, heading, $"AP {unit} (RES)-{month}", Credit: amount);

    /// <summary>
    ///     Returns the invented statements of <c>docs/exemplos-extrato</c>, by file name.
    /// </summary>
    /// <remarks>
    ///     The residential account has October, November and the first days of December 2026. November carries what
    ///     the summary of the month should point out: the energy bill paid twice (and so far above October), a part
    ///     charged inside the elevator maintenance, and the water bill of October paid in November. The general
    ///     account, in PDF, has December 2025 and January 2026, where the manager's fee doubles.
    /// </remarks>
    public static IReadOnlyDictionary<string, byte[]> Samples() => new Dictionary<string, byte[]>(StringComparer.Ordinal)
    {
        ["exemplo_residencial_conta-corrente_2026-10.xlsx"] = Panel(new(2026, 10, 1), 20_000.00m, October, late: 1_480.25m),
        ["exemplo_residencial_conta-corrente_2026-11.xlsx"] = Panel(new(2026, 11, 1), 16_700.00m, November, late: 980.10m),
        ["exemplo_residencial_conta-corrente_2026-12.xlsx"] = Panel(new(2026, 12, 1), 7_446.40m, December, late: 1_520.00m),
        ["exemplo_residencial_fundo-de-reserva_2026-11.xlsx"] = Panel(new(2026, 11, 1), 8_000.00m, Fund, "FUNDO DE RESERVA"),
        ["exemplo_geral_balancete_2025-12.pdf"] = Balance("EDIFÍCIO EXEMPLO (JARDIM DAS ACÁCIAS)", new(2025, 12, 1), null, GeneralDecember),
        ["exemplo_geral_balancete_2026-01.pdf"] = Balance("EDIFÍCIO EXEMPLO (JARDIM DAS ACÁCIAS)", new(2026, 1, 1), -4_230.00m, GeneralJanuary, breakAfter: 4),
    };

    public static IReadOnlyList<AdminLine> October { get; } =
    [
        Fee(5, 101, 500.00m, "10/2026"), Fee(5, 102, 500.00m, "10/2026"), Fee(6, 103, 500.00m, "10/2026"), Fee(6, 104, 500.00m, "10/2026"),
        Fee(7, 105, 500.00m, "10/2026"), Fee(9, 106, 500.00m, "10/2026"),
        new(13, "ELEVADOR - MANUTENÇÃO", "NF.: 100 10/2026 ELEVADORES SERRA AZUL", Debit: 1_500.00m),
        new(15, "LIMPEZA - MATERIAL", "NF.: 77 ATD-1001 CASA LIMPA COMERCIO", Debit: 600.00m),
        new(22, "ENERGIA ELETRICA", "NR. DOC: 555001 10/2026 LUZ DO VALE", Debit: 4_200.00m),
    ];

    public static IReadOnlyList<AdminLine> November { get; } =
    [
        Fee(3, 101, 500.00m, "11/2026"), Fee(4, 102, 500.00m, "11/2026"), Fee(5, 104, 500.00m, "11/2026"), Fee(5, 105, 500.00m, "11/2026"),
        Fee(6, 106, 500.00m, "11/2026"), Fee(11, 103, 500.00m, "10/2026"), Fee(11, 103, 16.40m, "10/2026", "MULTA"),
        new(10, "RECEBIDO", "ALUGUEL SALAO DE FESTAS - COMP. OUT/26", Credit: 180.00m),
        new(6, "ENERGIA ELETRICA", "NR. DOC: 555002 11/2026 LUZ DO VALE", Debit: 4_350.00m),
        new(9, "ELEVADOR - MANUTENÇÃO", "NF.: 131 Troca de peça do freio inclusa | ATD-1090 ELEVADORES SERRA AZUL", Debit: 1_900.00m),
        new(12, "ÁGUA E ESGOTO", "NR. DOC: 900345 10/2026 AGUAS DA SERRA", Debit: 1_100.00m),
        new(18, "ENERGIA ELETRICA", "NR. DOC: 555002 11/2026 LUZ DO VALE", Debit: 4_350.00m),
        new(20, "LIMPEZA - MATERIAL", "NF.: 91 ATD-1102 CASA LIMPA COMERCIO", Debit: 620.00m),
        new(30, "SERVIÇOS GRÁFICOS/CÓPIAS", "- ADM 11/2026", Debit: 130.00m),
    ];

    public static IReadOnlyList<AdminLine> December { get; } =
    [
        Fee(1, 106, 500.00m, "12/2026"), Fee(2, 101, 500.00m, "12/2026"), Fee(3, 102, 500.00m, "12/2026"),
        new(4, "LIMPEZA - MATERIAL", "NF.: 104  CASA LIMPA COMERCIO", Debit: 610.00m),
        new(7, "ELEVADOR - MANUTENÇÃO", "NF.: 160 12/2026 ELEVADORES SERRA AZUL", Debit: 1_500.00m),
    ];

    public static IReadOnlyList<AdminLine> Fund { get; } =
    [
        Fee(3, 101, 25.00m, "11/2026", "FUNDO RESERVA"), Fee(4, 102, 25.00m, "11/2026", "FUNDO RESERVA"), Fee(5, 104, 25.00m, "11/2026", "FUNDO RESERVA"),
        new(30, "IR FONTE S/RENDIMENTOS FINANC.", "11/2026", Debit: 9.80m),
        new(30, "RENDIMENTOS FINANCEIROS", "11/2026", Credit: 43.55m),
    ];

    public static IReadOnlyList<AdminLine> GeneralDecember { get; } =
    [
        new(30, "SINDICO PROFISSIONAL", "ADM 12/2025", Debit: 3_000.00m),
        new(30, "TAXA DE ADMINISTRACAO", "ADM 12/2025", Debit: 1_200.00m),
        new(31, "REMESSA ENVIO DE CRED EM CONTA", "REFERENTE A 2 PAGAMENTOS", Debit: 30.00m),
    ];

    public static IReadOnlyList<AdminLine> GeneralJanuary { get; } =
    [
        new(12, "DESPESAS DE CARTÓRIO", "NR. DOC: 0001999 REGISTRO DA ATA DA ASSEMBLEIA CARTORIO INVENTADO DE NOTAS", Debit: 208.40m),
        new(29, "SEGURO CONDOMÍNIO", "NR. DOC: 810999 ATD-900001 Parc.(1/6) SEGURADORA INVENTADA", Debit: 2_285.37m),
        new(29, "SERVIÇOS PRESTADOS", "NF.: 55 SERVICOS PRESTADOS EM JANEIRO DE 2026 PORTARIA INVENTADA", Debit: 9_576.63m),
        new(31, "CREDITO DE IMPOSTOS RETIDOS", "NF 01/2026", Credit: 612.40m),
        new(31, "SINDICO PROFISSIONAL", "ADM 01/2026", Debit: 6_000.00m),
        new(31, "TAXA DE ADMINISTRACAO", "ADM 01/2026", Debit: 1_200.00m),
    ];
}
