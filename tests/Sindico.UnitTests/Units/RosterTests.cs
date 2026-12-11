using Sindico.Common.Files;
using Sindico.Common.Import;
using Sindico.Identity.Domain;
using Sindico.Units.Domain;
using Sindico.UnitTests.Support;

namespace Sindico.UnitTests.Units;

public class RosterTests
{
    private static Sheet Sheet(params string[][] rows) => new("", rows);

    private static RosterLine Line(string? number, string? name = null, string? email = null, string? phone = null, string? kind = null, string? part = null, string? block = null) =>
        new(part, block, number, name, kind, email, phone);

    private static readonly Guid Marina = Guid.CreateVersion7();
    private static readonly Guid Paulo = Guid.CreateVersion7();

    /// <summary>
    ///     A condo with units 101 and 102, Marina linked to 101 with a phone, and Paulo registered without unit.
    /// </summary>
    private static RosterContext Context() => new(
        new HashSet<(string, string, string)> { ("", "", "101"), ("", "", "102") },
        new HashSet<((string, string, string), Guid)> { (("", "", "101"), Marina) },
        new KnownResidents(
            new Dictionary<string, Guid> { ["marina@exemplo.test"] = Marina, ["paulo@exemplo.test"] = Paulo },
            new Dictionary<string, Guid> { [Phone.Key("51 99999-0001")!] = Marina }),
        e => EmailAddress.LooksValid(e) ? EmailAddress.Normalize(e!) : null,
        Phone.Key);

    private static CheckedLine Check(RosterLine line) => Assert.Single(RosterCheck.Check([line], Context()));

    [Theory]
    [InlineData(" E-mail: ", "e mail")]
    [InlineData("Nº", "no")]
    [InlineData("PROPRIETÁRIO(A)", "proprietario a")]
    [InlineData(null, "")]
    public void Plain_text_has_no_accents_case_or_punctuation(string? text, string plain) =>
        Assert.Equal(plain, RosterText.Plain(text));

    [Theory]
    [InlineData("Owner", ResidentKind.Owner)]
    [InlineData(" Operator ", ResidentKind.Operator)]
    [InlineData("Proprietária", ResidentKind.Owner)]
    [InlineData("INQUILINO", ResidentKind.Tenant)]
    [InlineData("Locatário", ResidentKind.Tenant)]
    [InlineData("Operador de temporada", ResidentKind.Operator)]
    [InlineData("morador", ResidentKind.Dweller)]
    public void Kinds_are_read_from_the_words_people_use(string text, ResidentKind kind)
    {
        Assert.True(RosterKinds.TryParse(text, out var read));
        Assert.Equal(kind, read);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("3")]
    [InlineData("visitante")]
    public void Other_words_are_not_a_kind(string? text) => Assert.False(RosterKinds.TryParse(text, out _));

    [Theory]
    [InlineData("Apto 101", "101")]
    [InlineData("APARTAMENTO nº 12", "12")]
    [InlineData("ap. 7B", "7B")]
    [InlineData("Unidade 305", "305")]
    [InlineData(" LOJA 2 ", "LOJA 2")]
    [InlineData("Apto", "Apto")]
    [InlineData("Aptidão 3", "Aptidão 3")]
    public void The_word_that_only_says_unit_is_dropped(string cell, string number) =>
        Assert.Equal(number, RosterTable.UnitNumber(cell));

    [Fact]
    public void A_sheet_with_known_titles_is_read_row_by_row()
    {
        var lines = RosterTable.Read(Sheet(
            ["Condomínio Exemplo"],
            ["Relação de unidades", "", "10/12/2026"],
            ["Bloco", "Apto", "Nome", "Fração ideal", "E-mail", "Telefone", "Celular", "Tipo", "Parte"],
            ["A", "Apto 101", "Ana Almeida", "0,0075", "ana@exemplo.test", "(51) 3333-0000", "(51) 99999-0101", "Inquilina", "Residencial"],
            ["A", "102", "Bruno Barros", "0,0075", "", "(51) 3333-0001", "", "", ""],
            ["", "", "", "", "", "", "", "", ""],
            ["B", "201", "", "", "", "", "", "", ""]), "Comercial")!;

        Assert.Equal(
        [
            new RosterLine("Residencial", "A", "101", "Ana Almeida", "Inquilina", "ana@exemplo.test", "(51) 99999-0101"),
            new RosterLine("Comercial", "A", "102", "Bruno Barros", null, "", "(51) 3333-0001"),
            new RosterLine("Comercial", "B", "201", "", null, "", ""),
        ], lines);
    }

    [Fact]
    public void A_name_column_called_by_a_kind_says_the_kind_and_merged_units_are_carried_down()
    {
        var lines = RosterTable.Read(Sheet(
            ["Unidade", "Proprietário", "E-mail"],
            ["101", "Ana Almeida", "ana@exemplo.test"],
            ["", "Bruno Barros", "bruno@exemplo.test"],
            ["Unidade", "Proprietário", "E-mail"],
            ["102"]), null)!;

        Assert.Equal([("101", "Ana Almeida", "Owner"), ("101", "Bruno Barros", "Owner"), ("102", "", "Owner")], lines.Select(l => (l.Number!, l.Name!, l.Kind!)));
        Assert.All(lines, l => Assert.Null(l.Part));
    }

    [Fact]
    public void A_person_before_any_unit_keeps_the_unit_empty()
    {
        var line = Assert.Single(RosterTable.Read(Sheet(["Unidade", "Nome"], ["", "Ana Almeida"]), null)!);

        Assert.Equal(("", "Ana Almeida"), (line.Number, line.Name));
    }

    [Fact]
    public void A_sheet_with_only_the_units_is_read()
    {
        var lines = RosterTable.Read(Sheet(["Unidades"], ["101"], ["102"]), null)!;

        Assert.Equal(["101", "102"], lines.Select(l => l.Number));
    }

    [Fact]
    public void A_sheet_a_program_cannot_follow_is_left_for_the_reader()
    {
        // Two people per row, no title for the unit, a unit column beside columns nobody knows, and no title at all.
        Assert.Null(RosterTable.Read(Sheet(["Unidade", "Proprietário", "Inquilino"], ["101", "Ana", "Bruno"]), null));
        Assert.Null(RosterTable.Read(Sheet(["Nome", "E-mail"], ["Ana", "ana@exemplo.test"]), null));
        Assert.Null(RosterTable.Read(Sheet(["Unidade", "Observações"], ["101", "Ana, inquilina"]), null));
        Assert.Null(RosterTable.Read(Sheet(["101", "Ana"]), null));
        Assert.Null(RosterTable.Read(Sheet(), null));
    }

    [Fact]
    public void The_title_row_is_looked_for_only_near_the_top()
    {
        string[][] filler = [.. Enumerable.Repeat<string[]>(["texto solto"], RosterTable.HeaderSearchRows)];

        Assert.NotNull(RosterTable.Read(Sheet([.. filler[1..], ["Unidade", "Nome"], ["101", "Ana"]]), null));
        Assert.Null(RosterTable.Read(Sheet([.. filler, ["Unidade", "Nome"], ["101", "Ana"]]), null));
    }

    [Fact]
    public void A_new_unit_with_a_new_person_is_clean()
    {
        var line = Check(Line(" 201 ", " Ana  Almeida ", " ANA@Exemplo.test ", "(51) 99999-0201", "Inquilina", "residencial", "a"));

        Assert.Equal(("RESIDENCIAL", "A", "201", "Ana Almeida", "ana@exemplo.test", "(51) 99999-0201"), (line.Part, line.Block, line.Number, line.Name, line.Email, line.Phone));
        Assert.Equal((ResidentKind.Tenant, true, false, RosterPerson.New, false), (line.Kind, line.KindGiven, line.UnitExists, line.Person, line.LinkExists));
        Assert.Empty(line.Problems);
        Assert.False(line.Blocked);
        Assert.True(line.PhoneCounts);
    }

    [Fact]
    public void What_the_condo_already_has_is_recognized()
    {
        var linked = Check(Line("101", "Marina", "marina@exemplo.test", "51 99999-0001"));
        var known = Check(Line("102", null, "paulo@exemplo.test"));
        var unitOnly = Check(Line("102"));

        Assert.Equal((true, RosterPerson.Known, true), (linked.UnitExists, linked.Person, linked.LinkExists));
        Assert.Equal((true, RosterPerson.Known, false), (known.UnitExists, known.Person, known.LinkExists));
        Assert.Equal((true, RosterPerson.None, false), (unitOnly.UnitExists, unitOnly.Person, unitOnly.LinkExists));
        Assert.Empty(linked.Problems.Concat(known.Problems).Concat(unitOnly.Problems));
        Assert.Equal((ResidentKind.Owner, false, false), (unitOnly.Kind, unitOnly.KindGiven, unitOnly.PhoneCounts));
    }

    [Theory]
    [InlineData(null, "Ana", "ana@exemplo.test", RosterProblem.NumberRequired)]
    [InlineData("123456789012345678901", null, null, RosterProblem.LabelTooLong)]
    [InlineData("201", null, "nova@exemplo.test", RosterProblem.NameRequired)]
    [InlineData("201", "Ana", "ana@exemplo", RosterProblem.InvalidEmail)]
    [InlineData("201", "Ana", "a@exemplo.test; b@exemplo.test", RosterProblem.InvalidEmail)]
    public void A_line_that_cannot_be_saved_is_blocked(string? number, string? name, string? email, RosterProblem problem)
    {
        var line = Check(Line(number, name, email));

        Assert.Equal([problem], line.Problems);
        Assert.True(line.Blocked);
    }

    [Fact]
    public void A_block_or_a_part_that_is_too_long_blocks_too()
    {
        var tooLong = new string('x', 21);

        Assert.Equal([RosterProblem.LabelTooLong], Check(Line("1", block: tooLong)).Problems);
        Assert.Equal([RosterProblem.LabelTooLong], Check(Line("1", part: tooLong)).Problems);
        Assert.Empty(Check(Line(tooLong[1..], part: tooLong[1..], block: tooLong[1..])).Problems);
    }

    [Fact]
    public void A_person_without_e_mail_is_left_out_and_the_unit_still_counts()
    {
        var byName = Check(Line("201", "Ana Almeida"));
        var byPhone = Check(Line("201", phone: "51 99999-0201"));

        Assert.All([byName, byPhone], line =>
        {
            Assert.Equal([RosterProblem.NoEmail], line.Problems);
            Assert.Equal((RosterPerson.LeftOut, false), (line.Person, line.Blocked));
        });
    }

    [Fact]
    public void A_phone_that_cannot_be_used_is_a_warning_and_does_not_count()
    {
        var invalid = Check(Line("201", "Ana", "ana@exemplo.test", "3333-0000"));
        var ofMarina = Check(Line("201", "Ana", "ana@exemplo.test", "(51) 9999-0001"));
        var ofMarinaAsPaulo = Check(Line("201", null, "paulo@exemplo.test", "51 99999-0001"));

        Assert.Equal([RosterProblem.InvalidPhone], invalid.Problems);
        Assert.Equal([RosterProblem.PhoneTaken], ofMarina.Problems);
        Assert.Equal((false, false, false, false), (invalid.Blocked, invalid.PhoneCounts, ofMarina.Blocked, ofMarina.PhoneCounts));
        Assert.Equal([RosterProblem.PhoneTaken], ofMarinaAsPaulo.Problems);
    }

    [Fact]
    public void A_kind_that_is_not_understood_is_a_warning_and_the_person_enters_as_owner()
    {
        var line = Check(Line("201", "Ana", "ana@exemplo.test", kind: "visitante"));

        Assert.Equal([RosterProblem.UnknownKind], line.Problems);
        Assert.Equal((ResidentKind.Owner, false, false), (line.Kind, line.KindGiven, line.Blocked));
        Assert.Empty(Check(Line("201", kind: "visitante")).Problems);
    }

    [Fact]
    public void Lines_are_checked_against_each_other()
    {
        var lines = RosterCheck.Check(
        [
            Line("201", "Ana Almeida", "ana@exemplo.test", "51 99999-0201"),
            Line("202", null, "ANA@exemplo.test", "51 9999-0201"),
            Line("201", "Ana", "ana@exemplo.test"),
            Line("203", "Bruno", "bruno@exemplo.test", "(51) 99999-0201"),
            Line("204"),
            Line("204"),
            Line("205", "Sem e-mail"),
            Line("205", "Outra sem e-mail"),
        ], Context());

        // The same person in two units is fine, named once; the same phone twice is fine for the same person.
        Assert.Empty(lines[0].Problems);
        Assert.Empty(lines[1].Problems);
        Assert.Equal([RosterProblem.Repeated], lines[2].Problems);
        Assert.Equal([RosterProblem.PhoneTaken], lines[3].Problems);
        Assert.Empty(lines[4].Problems);
        Assert.Equal([RosterProblem.Repeated], lines[5].Problems);
        Assert.Equal([RosterProblem.NoEmail], lines[6].Problems);
        Assert.Equal([RosterProblem.NoEmail], lines[7].Problems);
        Assert.DoesNotContain(lines, l => l.Blocked);
    }

    [Fact]
    public void What_the_reader_doubted_is_shown_with_the_line()
    {
        var line = Check(new RosterLine(null, null, "201", "Ana", null, "ana@exemplo.test", null, "  nome   ilegível ", true));

        Assert.Equal([RosterProblem.Unsure, RosterProblem.Unverified], line.Problems);
        Assert.Equal(("nome ilegível", true, false), (line.Note, line.Unverified, line.Blocked));
    }

    [Theory]
    [InlineData(RosterProblem.NumberRequired, true)]
    [InlineData(RosterProblem.LabelTooLong, true)]
    [InlineData(RosterProblem.NameRequired, true)]
    [InlineData(RosterProblem.InvalidEmail, true)]
    [InlineData(RosterProblem.NoEmail, false)]
    [InlineData(RosterProblem.InvalidPhone, false)]
    [InlineData(RosterProblem.PhoneTaken, false)]
    [InlineData(RosterProblem.UnknownKind, false)]
    [InlineData(RosterProblem.Repeated, false)]
    [InlineData(RosterProblem.Unsure, false)]
    [InlineData(RosterProblem.Unverified, false)]
    public void Only_what_cannot_be_saved_blocks(RosterProblem problem, bool blocks) =>
        Assert.Equal(blocks, RosterCheck.Blocks(problem));

    [Fact]
    public void A_value_that_is_not_in_the_file_is_marked()
    {
        const string source = "101 | Ana Almeida | Ana@Exemplo.test | (51) 99999-0101\n102 | Bruno | | 51 3333 0000";
        var lines = RosterEvidence.Mark(
        [
            Line("101", "Ana Almeida", "ana@exemplo.test", "+55 51 99999-0101"),
            Line("101", "Ana Almeida", "ana@exemplo.com", "51999990101"),
            Line("101", "Ana Almeida", "ana@exemplo.test", "51999990102"),
            Line("102", "Bruno", " ", "33330000"),
            Line("103"),
        ], source);

        Assert.Equal([false, true, true, false, false], lines.Select(l => l.Unverified));
        Assert.Equal("ana@exemplo.com", lines[1].Email);
    }

    [Fact]
    public void The_sample_building_is_read_whole_from_its_table()
    {
        var lines = RosterTable.Read(SheetReader.ReadCsv(RosterSample.Csv()), "Residencial")!;

        Assert.Equal(RosterSample.Rows().Count, lines.Count);
        Assert.Equal(RosterSample.Units, lines.Select(l => l.Number).Distinct().Count());
        Assert.Equal(RosterSample.OperatorUnits, lines.Count(l => l.Email == RosterSample.OperatorEmail));
        Assert.All(lines, l => Assert.Equal("Residencial", l.Part));
    }

    /// <summary>
    ///     Verifies that the template the site offers, as Excel saves it, is read straight from its columns.
    /// </summary>
    [Fact]
    public void The_template_the_site_offers_is_read_without_the_model()
    {
        var text = SheetReader.Decode([0xEF, 0xBB, 0xBF, .. System.Text.Encoding.UTF8.GetBytes(
            "Unidade;Bloco;Nome;Papel;E-mail;Celular\r\n101;;Maria Exemplo (apague esta linha);Proprietário;maria@exemplo.com;(51) 99999-0001\r\n102;;Temporada Exemplo (apague esta linha);Operador de temporada;reservas@exemplo.com;(51) 99999-0002\r\n")]);

        var lines = RosterTable.Read(SheetReader.ReadCsv(text), "Residencial")!;

        Assert.Equal([("101", "maria@exemplo.com"), ("102", "reservas@exemplo.com")], lines.Select(l => (l.Number!, l.Email!)));
        Assert.Equal([ResidentKind.Owner, ResidentKind.Operator], lines.Select(l => RosterKinds.TryParse(l.Kind, out var kind) ? kind : (ResidentKind?)null));
        Assert.All(lines, l => Assert.Equal(("Residencial", ""), (l.Part, l.Block)));
    }

    [Fact]
    public void A_title_row_with_an_empty_cell_or_an_unknown_column_is_still_a_title_row()
    {
        var onlyUnits = RosterTable.Read(Sheet(["Bloco", "", "Apto"], ["A", "", "101"]), null)!;
        var nameAndMore = RosterTable.Read(Sheet(["Unidade", "Nome", "Fração ideal"], ["101", "Ana Almeida", "0,0075"]), null)!;
        var emailAndMore = RosterTable.Read(Sheet(["Unidade", "E-mail", "Fração ideal"], ["101", "ana@exemplo.test", "0,0075"]), null)!;

        Assert.Equal(("A", "101"), (Assert.Single(onlyUnits).Block, Assert.Single(onlyUnits).Number));
        Assert.Equal("Ana Almeida", Assert.Single(nameAndMore).Name);
        Assert.Equal("ana@exemplo.test", Assert.Single(emailAndMore).Email);
        Assert.Null(RosterTable.Read(Sheet(["Unidade", "Fração ideal"], ["101", "0,0075"]), null));
    }

    [Fact]
    public void A_row_shorter_than_the_titles_is_read_with_the_rest_empty()
    {
        var lines = RosterTable.Read(Sheet(["Unidade", "Nome", "E-mail", "Celular"], ["101", "Ana Almeida", "ana@exemplo.test"], ["102", "Bruno Barros"], ["103"]), null)!;

        Assert.Equal([("101", "Ana Almeida", "ana@exemplo.test", ""), ("102", "Bruno Barros", "", ""), ("103", "", "", "")],
            lines.Select(l => (l.Number!, l.Name!, l.Email!, l.Phone!)));
    }

    [Fact]
    public void Lines_without_a_unit_do_not_repeat_each_other_and_an_empty_line_repeats_one_whose_person_stays_out()
    {
        var lines = RosterCheck.Check(
        [
            Line("", "Ana Almeida", "ana@exemplo.test"),
            Line("", "Ana Almeida", "ana@exemplo.test"),
            Line("206", "Bruno", "isto nao e e-mail"),
            Line("206"),
        ], Context());

        Assert.Equal([RosterProblem.NumberRequired], lines[0].Problems);
        Assert.Equal([RosterProblem.NumberRequired], lines[1].Problems);
        Assert.Equal([RosterProblem.InvalidEmail], lines[2].Problems);
        Assert.Equal([RosterProblem.Repeated], lines[3].Problems);
    }

    [Fact]
    public void A_phone_shorter_than_the_compared_end_is_looked_for_whole()
    {
        var lines = RosterEvidence.Mark([Line("101", "Ana", null, "0101"), Line("102", "Bruno", null, "0202")], "101 | Ana | ramal 0101");

        Assert.True("0101".Length < RosterEvidence.PhoneTailLength);
        Assert.Equal([false, true], lines.Select(l => l.Unverified));
    }
}
