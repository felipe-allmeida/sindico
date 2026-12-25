using System.Text;
using Sindico.Common.Import;
using Sindico.Common.Tenancy;
using Sindico.Identity.Domain;
using Sindico.Identity.Infrastructure;
using Sindico.Persistence;
using Sindico.Units;
using Sindico.Units.Domain;
using Sindico.Units.Infrastructure;
using Sindico.UnitTests.Support;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using UglyToad.PdfPig.Content;
using UglyToad.PdfPig.Core;
using UglyToad.PdfPig.Fonts.Standard14Fonts;
using UglyToad.PdfPig.Writer;

namespace Sindico.UnitTests.Units;

public class RosterDeskTests
{
    private readonly TestDb _db = new();
    private readonly Guid _condo = Guid.CreateVersion7();
    private readonly FakeReader _reader = new();

    /// <summary>
    ///     Stands in for the language model: answers what the test scripted and keeps what it was shown.
    /// </summary>
    private sealed class FakeReader : IRosterReader
    {
        public bool IsConfigured { get; set; } = true;
        public Func<string, IReadOnlyList<RosterLine>?> Text { get; set; } = _ => [];
        public Func<byte[], IReadOnlyList<RosterLine>?> Pdf { get; set; } = _ => [];
        public List<string> Texts { get; } = [];
        public int Pdfs { get; private set; }

        public Task<IReadOnlyList<RosterLine>?> ReadTextAsync(string text, CancellationToken ct)
        {
            lock (Texts) Texts.Add(text);
            return Task.FromResult(Text(text));
        }

        public Task<IReadOnlyList<RosterLine>?> ReadPdfAsync(byte[] pdf, CancellationToken ct)
        {
            lock (Texts) Pdfs++;
            return Task.FromResult(Pdf(pdf));
        }
    }

    private (RosterDesk Desk, AppDbContext Db) Open(Guid? condo = null)
    {
        var tenant = new TenantContext();
        tenant.Set(condo ?? _condo);
        var db = _db.As(condo ?? _condo);
        return (new RosterDesk(db, new ResidentRegistry(db, tenant, _db.Clock), _reader, _db.Clock, NullLogger<RosterDesk>.Instance), db);
    }

    private static byte[] Bytes(string text) => Encoding.UTF8.GetBytes(text);

    private static RosterLine Line(string number, string? name = null, string? email = null, string? phone = null, string? kind = null) =>
        new(null, null, number, name, kind, email, phone);

    private static byte[] Pdf(params string[] pages)
    {
        var builder = new PdfDocumentBuilder();
        var font = builder.AddStandard14Font(Standard14Font.Helvetica);
        foreach (var text in pages) builder.AddPage(PageSize.A4).AddText(text, 9, new PdfPoint(30, 700), font);
        return builder.Build();
    }

    [Fact]
    public async Task The_sample_building_enters_from_the_file_and_entering_again_changes_nothing()
    {
        var (desk, db) = Open();

        var reading = (await desk.ReadAsync(RosterSample.Xlsx(), " Residencial ", default)).Value!;
        var preview = await desk.CheckAsync(reading.Lines, default);
        var first = (await desk.SaveAsync(reading.Lines, true, default)).Value!;

        Assert.Equal(RosterSource.Table, reading.Source);
        Assert.Empty(_reader.Texts);
        Assert.DoesNotContain(preview, l => l.Blocked);
        Assert.All(preview, l => Assert.Equal(("RESIDENCIAL", false), (l.Part, l.UnitExists)));
        Assert.Equal(new RosterOutcome(RosterSample.Units, 0, 115, 0, 121, 0, 6), first);

        var (again, fresh) = Open();
        var second = (await again.SaveAsync((await again.ReadAsync(Bytes(RosterSample.Csv()), "residencial", default)).Value!.Lines, true, default)).Value!;
        var recheck = await again.CheckAsync(reading.Lines, default);

        Assert.Equal(new RosterOutcome(0, RosterSample.Units, 0, 115, 0, 121, 6), second);
        Assert.Equal((RosterSample.Units, 121, 115), (await fresh.Set<Unit>().CountAsync(), await fresh.Set<Occupancy>().CountAsync(), await fresh.Set<Membership>().CountAsync()));
        Assert.All(recheck, l => Assert.True(l.UnitExists));
        Assert.All(recheck.Where(l => l.Person == RosterPerson.Known), l => Assert.True(l.LinkExists));
        Assert.DoesNotContain(recheck, l => l.Person == RosterPerson.New);
        await db.DisposeAsync();
    }

    [Fact]
    public async Task One_person_is_linked_to_many_units_as_operator()
    {
        var (desk, db) = Open();

        await desk.SaveAsync((await desk.ReadAsync(Bytes(RosterSample.Csv()), null, default)).Value!.Lines, false, default);

        var user = await db.Set<User>().SingleAsync(u => u.Email == RosterSample.OperatorEmail);
        var links = await db.Set<Occupancy>().Where(o => o.UserId == user.Id).ToListAsync();
        var membership = await db.Set<Membership>().SingleAsync(m => m.UserId == user.Id);
        Assert.Equal(RosterSample.OperatorUnits, links.Count);
        Assert.All(links, l => Assert.Equal(ResidentKind.Operator, l.Kind));
        Assert.Equal(("Temporada Sul Hospedagens", Role.Resident, "5551990000001"), (user.Name, membership.Role, membership.Phone));
    }

    [Fact]
    public async Task People_who_are_already_there_keep_name_role_and_phone_and_the_kind_only_changes_when_said()
    {
        var (desk, db) = Open();
        var manager = new User("sindica@exemplo.test", "Paula Souza", _db.Clock.GetUtcNow());
        var membership = new Membership(_condo, manager.Id, Role.Manager, _db.Clock.GetUtcNow());
        membership.SetPhone("51 99999-0001");
        db.AddRange(manager, membership);
        await db.SaveChangesAsync();

        var first = (await desk.SaveAsync(
        [
            Line("101", "Outro Nome", "SINDICA@exemplo.test", "51 98888-0002", "Inquilina"),
            Line("101", "Ana Almeida", "ana@exemplo.test", "51 99999-0001"),
            Line("102", null, "ana@exemplo.test", "51 97777-0003"),
            Line("102", "Bruno Barros", "bruno@exemplo.test", "51 97777-0003"),
            Line("103", "Sem E-mail", null, "51 96666-0004"),
        ], false, default)).Value!;
        var second = (await desk.SaveAsync([Line("101", null, "sindica@exemplo.test"), Line("102", null, "ana@exemplo.test", null, "Morador")], false, default)).Value!;

        Assert.Equal(new RosterOutcome(3, 0, 2, 1, 4, 0, 1), first);
        Assert.Equal(new RosterOutcome(0, 2, 0, 2, 0, 2, 0), second);
        Assert.Equal(("Paula Souza", Role.Manager, "5551999990001"), (manager.Name, membership.Role, membership.Phone));
        var people = await (from m in db.Set<Membership>() join u in db.Set<User>() on m.UserId equals u.Id select new { u.Email, u.Name, m.Phone, m.Role }).ToDictionaryAsync(p => p.Email);
        // The phone of the manager is not given to Ana; the one Ana has first in the file is hers, and Bruno stays without.
        Assert.Equal(("Ana Almeida", "5551977770003", Role.Resident), (people["ana@exemplo.test"].Name, people["ana@exemplo.test"].Phone, people["ana@exemplo.test"].Role));
        Assert.Null(people["bruno@exemplo.test"].Phone);
        var kinds = await (from o in db.Set<Occupancy>() join u in db.Set<Unit>() on o.UnitId equals u.Id join p in db.Set<User>() on o.UserId equals p.Id select new { u.Number, p.Email, o.Kind }).ToListAsync();
        Assert.Equal(ResidentKind.Tenant, kinds.Single(k => k is { Number: "101", Email: "sindica@exemplo.test" }).Kind);
        Assert.Equal(ResidentKind.Dweller, kinds.Single(k => k is { Number: "102", Email: "ana@exemplo.test" }).Kind);
    }

    [Fact]
    public async Task A_roster_with_a_blocked_line_saves_nothing()
    {
        var (desk, db) = Open();

        var blocked = await desk.SaveAsync([Line("101", "Ana", "ana@exemplo.test"), Line("", "Bruno", "bruno@exemplo.test")], false, default);
        var empty = await desk.SaveAsync([], false, default);
        var tooMany = await desk.SaveAsync([.. Enumerable.Range(1, RosterDesk.MaxLines + 1).Select(i => Line(i.ToString()))], false, default);

        Assert.Same(UnitErrors.ImportHasProblems, blocked.Error);
        Assert.Same(UnitErrors.ImportNothingFound, empty.Error);
        Assert.Same(UnitErrors.ImportTooMany, tooMany.Error);
        Assert.Equal(0, await db.Set<Unit>().CountAsync() + await db.Set<User>().CountAsync());
    }

    [Fact]
    public async Task One_condo_does_not_see_or_touch_the_roster_of_another()
    {
        var other = Guid.CreateVersion7();
        var (deskA, _) = Open();
        var (deskB, dbB) = Open(other);
        await deskA.SaveAsync([Line("101", "Ana Almeida", "ana@exemplo.test", "51 99999-0101")], false, default);

        var seenFromB = Assert.Single(await deskB.CheckAsync([Line("101", null, "ana@exemplo.test", "51 99999-0101")], default));
        var saved = (await deskB.SaveAsync([Line("101", "Ana de Outro Nome", "ana@exemplo.test", "51 99999-0101")], false, default)).Value!;

        // The account is the same person everywhere, but for condo B she is new, and so are the unit and the phone.
        Assert.Equal((false, RosterPerson.New, false), (seenFromB.UnitExists, seenFromB.Person, seenFromB.LinkExists));
        Assert.Equal([RosterProblem.NameRequired], seenFromB.Problems);
        Assert.Equal(new RosterOutcome(1, 0, 1, 0, 1, 0, 0), saved);
        Assert.Equal("Ana Almeida", (await dbB.Set<User>().SingleAsync()).Name);
        Assert.Equal((1, 1), (await dbB.Set<Unit>().CountAsync(), await dbB.Set<Membership>().CountAsync()));
    }

    [Fact]
    public async Task A_sheet_the_table_reader_cannot_follow_goes_to_the_reader_in_pieces()
    {
        var (desk, _) = Open();
        string[][] rows = [["Relação"], ["Unidade", "Proprietário", "Inquilino"], [], .. Enumerable.Range(1, RosterDesk.RowsPerCall + 10).Select(i => new[] { $"{100 + i}", $"Dono {i}", $"dono{i}@exemplo.test" })];
        _reader.Text = text => [.. text[text.IndexOf(RosterDesk.RowsMark, StringComparison.Ordinal)..].Split('\n').Where(l => l.Contains('@')).Select(l => l.Split(" | ")).Select(c => Line(c[0], c[1], c[2])), Line("999", "Inventado", "inventado@exemplo.test")];

        var reading = (await desk.ReadAsync(RosterSample.Workbook(("Torre A", rows)), "Residencial", default)).Value!;

        Assert.Equal(RosterSource.Model, reading.Source);
        Assert.Equal(2, _reader.Texts.Count);
        Assert.Contains(_reader.Texts, t => t.StartsWith($"Sheet: Torre A\n{RosterDesk.RowsMark}\nRelação\nUnidade | Proprietário | Inquilino\n101 | ", StringComparison.Ordinal));
        Assert.Contains(_reader.Texts, t => t.StartsWith($"Sheet: Torre A\n{RosterDesk.ContextMark}\nRelação\nUnidade | Proprietário | Inquilino\n101 | Dono 1 | dono1@exemplo.test\n{RosterDesk.RowsMark}\n", StringComparison.Ordinal));
        Assert.Equal(RosterDesk.RowsPerCall + 10 + 2, reading.Lines.Count);
        Assert.All(reading.Lines, l => Assert.Equal((l.Number == "999", "Residencial"), (l.Unverified, l.Part)));
    }

    [Fact]
    public async Task A_pdf_goes_to_the_reader_a_few_pages_at_a_time_and_its_values_are_checked_against_its_text()
    {
        var (desk, _) = Open();
        var page = "101 Ana Almeida ana@exemplo.test 51 99999-0101 " + string.Concat(Enumerable.Repeat("Relacao de unidades do condominio. ", 4));
        _reader.Pdf = _ => [Line("101", "Ana Almeida", "ana@exemplo.test", "51 99999-0101"), Line("102", "Bruno", "bruno@exemplo.test")];

        var reading = (await desk.ReadAsync(Pdf(page, page, page), null, default)).Value!;

        Assert.Equal((RosterSource.Model, 2, 4), (reading.Source, _reader.Pdfs, reading.Lines.Count));
        Assert.Equal([false, true, false, true], reading.Lines.Select(l => l.Unverified));
        Assert.All(reading.Lines, l => Assert.Null(l.Part));
    }

    [Fact]
    public async Task A_scanned_pdf_has_no_text_to_check_against()
    {
        var (desk, _) = Open();
        _reader.Pdf = _ => [Line("101", "Ana", "ana@exemplo.test")];

        var reading = (await desk.ReadAsync(Pdf("x"), null, default)).Value!;

        Assert.False(Assert.Single(reading.Lines).Unverified);
    }

    [Fact]
    public async Task Files_that_cannot_be_read_say_why()
    {
        var (desk, _) = Open();
        byte[] png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0];
        byte[] oldExcel = [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1];
        byte[] brokenZip = [0x50, 0x4B, 0x03, 0x04, 1, 2, 3];
        var free = Bytes("Lista de moradores\n101 Ana\n");

        Assert.Same(UnitErrors.ImportUnknownFile, (await desk.ReadAsync(png, null, default)).Error);
        Assert.Same(UnitErrors.ImportOldExcel, (await desk.ReadAsync(oldExcel, null, default)).Error);
        Assert.Same(UnitErrors.ImportUnknownFile, (await desk.ReadAsync(brokenZip, null, default)).Error);
        Assert.Same(UnitErrors.ImportUnknownFile, (await desk.ReadAsync([65, 0, 66], null, default)).Error);
        Assert.Same(UnitErrors.ImportUnknownFile, (await desk.ReadAsync(Bytes("%PDF-1.7 quebrado"), null, default)).Error);
        Assert.Same(UnitErrors.ImportNothingFound, (await desk.ReadAsync(Bytes("Unidade;Nome\n"), null, default)).Error);
        Assert.Same(UnitErrors.ImportNothingFound, (await desk.ReadAsync(free, null, default)).Error);
        Assert.Same(UnitErrors.ImportTooMany, (await desk.ReadAsync(Bytes(RosterSample.Csv([["Unidade"], .. Enumerable.Range(1, RosterDesk.MaxLines + 1).Select(i => new[] { $"{i}" })])), null, default)).Error);
        Assert.Same(UnitErrors.ImportTooMany, (await desk.ReadAsync(Pdf([.. Enumerable.Repeat("x", RosterDesk.MaxPdfPages + 1)]), null, default)).Error);

        _reader.Text = _ => null;
        _reader.Pdf = _ => null;
        Assert.Same(UnitErrors.ImportReaderFailed, (await desk.ReadAsync(free, null, default)).Error);
        Assert.Same(UnitErrors.ImportReaderFailed, (await desk.ReadAsync(Pdf("x"), null, default)).Error);

        _reader.IsConfigured = false;
        Assert.Same(UnitErrors.ImportReaderOff, (await desk.ReadAsync(free, null, default)).Error);
        Assert.Same(UnitErrors.ImportReaderOff, (await desk.ReadAsync(Pdf("x"), null, default)).Error);
        Assert.True((await desk.ReadAsync(Bytes(RosterSample.Csv()), null, default)).IsSuccess);
    }

    [Fact]
    public async Task Sheets_of_a_workbook_name_the_part_unless_the_team_says_it()
    {
        var (desk, _) = Open();
        var workbook = RosterSample.Workbook(("Residencial", [["Unidade"], ["101"]]), ("Comercial", [["Unidade", "Parte"], ["LOJA 1", ""], ["LOJA 2", "Garagem"]]));

        var bySheet = (await desk.ReadAsync(workbook, null, default)).Value!.Lines;
        var bySaid = (await desk.ReadAsync(workbook, "Torre", default)).Value!.Lines;
        var single = (await desk.ReadAsync(RosterSample.Workbook(("Planilha1", [["Unidade"], ["101"]])), "  ", default)).Value!.Lines;

        Assert.Equal(["Residencial", "Comercial", "Garagem"], bySheet.Select(l => l.Part));
        Assert.Equal(["Torre", "Torre", "Garagem"], bySaid.Select(l => l.Part));
        Assert.Null(Assert.Single(single).Part);
    }
}
