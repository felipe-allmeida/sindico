using System.Text;
using Sindico.Common.Files;
using Sindico.Common.Import;
using Sindico.Common.Results;
using Sindico.Persistence;
using Sindico.Common.Security;
using Sindico.Units.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using UglyToad.PdfPig;
using UglyToad.PdfPig.Writer;

namespace Sindico.Units.Infrastructure;

/// <summary>
///     Says how the lines of a roster were taken from the file.
/// </summary>
public enum RosterSource
{
    /// <summary>
    ///     The header of the spreadsheet named the columns, and the rows were read as they are.
    /// </summary>
    Table,
    /// <summary>
    ///     A language model read the file and wrote the lines.
    /// </summary>
    Model,
}

/// <summary>
///     Represents the lines read from a file, before they are checked.
/// </summary>
public sealed record RosterReading(RosterSource Source, IReadOnlyList<RosterLine> Lines);

/// <summary>
///     Represents what saving a roster changed in the condo.
/// </summary>
/// <param name="PeopleLeftOut">How many lines named a person who was not registered, for lack of an e-mail.</param>
public sealed record RosterOutcome(
    int UnitsCreated, int UnitsExisting, int PeopleAdded, int PeopleKnown, int LinksCreated, int LinksExisting, int PeopleLeftOut);

/// <summary>
///     Reads a roster of units and people from a file, checks it against the condo and saves it.
/// </summary>
/// <remarks>
///     The file is never stored: it is read in memory and what comes out are lines for the team to check. Saving
///     the same lines twice changes nothing the second time, because a unit is known by part, block and number, a
///     person by the e-mail, and a link by the unit and the person.
/// </remarks>
public sealed class RosterDesk(
    AppDbContext db, IResidentRegistry registry, IRosterReader reader, TimeProvider clock, ILogger<RosterDesk> logger)
{
    public const int MaxLines = 2000;
    public const int MaxPdfPages = 40;

    /// <summary>
    ///     The number of rows of text sent to the reader in one call.
    /// </summary>
    public const int RowsPerCall = 50;

    /// <summary>
    ///     The number of rows from the top of a sheet repeated in every call, so the reader always sees the header.
    /// </summary>
    public const int HeaderRows = 3;

    /// <summary>
    ///     The line that comes before the top rows repeated in a piece of text.
    /// </summary>
    public const string ContextMark = "Top of the sheet, for context only (these rows were already read):";

    /// <summary>
    ///     The line that comes before the rows a piece of text asks the reader to read.
    /// </summary>
    public const string RowsMark = "Rows to read:";

    public const int PagesPerCall = 2;
    public const int ParallelCalls = 4;

    /// <summary>
    ///     The number of letters and digits from which the pages of a PDF count as carrying their own text.
    /// </summary>
    public const int OwnTextLength = 80;

    public async Task<Result<RosterReading>> ReadAsync(byte[] content, string? defaultPart, CancellationToken ct)
    {
        var header = content.AsSpan(0, Math.Min(content.Length, FileRules.HeaderLength));
        var type = FileRules.DetectType(header);
        var part = string.IsNullOrWhiteSpace(defaultPart) ? null : defaultPart;

        IReadOnlyList<RosterLine>? lines;
        var source = RosterSource.Model;
        if (type == "application/pdf")
        {
            if (!reader.IsConfigured) return UnitErrors.ImportReaderOff;
            if (Pages(content) is not { } pieces) return UnitErrors.ImportUnknownFile;
            if (pieces.Count > (MaxPdfPages + PagesPerCall - 1) / PagesPerCall) return UnitErrors.ImportTooMany;
            lines = await AskAsync(pieces, async (piece, token) =>
            {
                var read = await reader.ReadPdfAsync(piece.Pdf, token);
                return read is null || piece.Text.Count(char.IsLetterOrDigit) < OwnTextLength ? read : RosterEvidence.Mark(read, piece.Text);
            }, ct);
        }
        else if (type is not null || SheetReader.LooksLikeOldExcel(header))
        {
            return type is null ? UnitErrors.ImportOldExcel : UnitErrors.ImportUnknownFile;
        }
        else
        {
            IReadOnlyList<Sheet>? sheets;
            if (SheetReader.LooksLikeXlsx(header))
            {
                using var stream = new MemoryStream(content);
                sheets = SheetReader.ReadXlsx(stream);
            }
            else
            {
                sheets = content.Contains((byte)0) ? null : [SheetReader.ReadCsv(SheetReader.Decode(content))];
            }

            if (sheets is null) return UnitErrors.ImportUnknownFile;
            lines = FromTables(sheets, part);
            if (lines is not null) source = RosterSource.Table;
            else if (!reader.IsConfigured) return UnitErrors.ImportReaderOff;
            else lines = await AskAsync(Pieces(sheets), async (text, token) => await reader.ReadTextAsync(text, token) is { } read ? RosterEvidence.Mark(read, text) : null, ct);
        }

        if (lines is null) return UnitErrors.ImportReaderFailed;
        if (lines.Count == 0) return UnitErrors.ImportNothingFound;
        if (lines.Count > MaxLines) return UnitErrors.ImportTooMany;
        if (part is not null) lines = [.. lines.Select(l => string.IsNullOrWhiteSpace(l.Part) ? l with { Part = part } : l)];
        logger.LogInformation("A roster was read from a file by {Source}: {Count} lines.", source, lines.Count);
        return new RosterReading(source, lines);
    }

    public async Task<IReadOnlyList<CheckedLine>> CheckAsync(IReadOnlyList<RosterLine> lines, CancellationToken ct)
    {
        var units = await db.Set<Unit>().AsNoTracking().ToDictionaryAsync(u => u.Id, u => (u.Part, u.Block, u.Number), ct);
        var links = (await db.Set<Occupancy>().AsNoTracking().Select(o => new { o.UnitId, o.UserId }).ToListAsync(ct))
            .Where(o => units.ContainsKey(o.UnitId)).Select(o => (units[o.UnitId], o.UserId)).ToHashSet();
        var context = new RosterContext(units.Values.ToHashSet(), links, await registry.KnownAsync(ct), registry.EmailOf, registry.PhoneKeyOf);
        return RosterCheck.Check(lines, context);
    }

    /// <summary>
    ///     Returns the parts the lines name that are not registered for the building, in the order they appear.
    /// </summary>
    public async Task<IReadOnlyList<string>> NewPartsAsync(IReadOnlyList<CheckedLine> rows, CancellationToken ct) =>
        NewParts(rows, await db.Set<Part>().AsNoTracking().ToListAsync(ct));

    private static List<string> NewParts(IReadOnlyList<CheckedLine> rows, IReadOnlyList<Part> parts)
    {
        var known = parts.Select(p => p.Name).ToHashSet();
        return [.. rows.Select(r => r.Part).Where(p => p.Length > 0 && p.Length <= PartLabel.MaxLength && !known.Contains(p)).Distinct()];
    }

    /// <summary>
    ///     Saves the units, the people and the links of the lines, in one go.
    /// </summary>
    /// <remarks>
    ///     <para>Nothing is saved while a line has a problem that blocks. The kind of an existing link only changes
    ///     when the line says the kind.</para>
    ///     <para>A part the building does not have yet is registered only when <paramref name="createParts" /> says
    ///     the team confirmed it. No unit is left without a part in a building that has parts: a line that names none
    ///     is refused there, and so is a file that brings the first parts to a building whose units have none.</para>
    /// </remarks>
    public async Task<Result<RosterOutcome>> SaveAsync(IReadOnlyList<RosterLine> lines, bool createParts, CancellationToken ct)
    {
        if (lines.Count == 0) return UnitErrors.ImportNothingFound;
        if (lines.Count > MaxLines) return UnitErrors.ImportTooMany;
        var rows = await CheckAsync(lines, ct);
        if (rows.Any(r => r.Blocked)) return UnitErrors.ImportHasProblems;

        var now = clock.GetUtcNow();
        var units = (await db.Set<Unit>().ToListAsync(ct)).ToDictionary(u => (u.Part, u.Block, u.Number));
        var parts = await db.Set<Part>().ToListAsync(ct);
        var fresh = NewParts(rows, parts);
        if ((parts.Count > 0 || fresh.Count > 0) && rows.Any(r => r.Part.Length == 0)) return UnitErrors.ImportPartRequired;
        if (fresh.Count > 0)
        {
            if (!createParts) return UnitErrors.ImportNewParts;
            if (parts.Count == 0 && units.Keys.Any(u => u.Part.Length == 0)) return UnitErrors.ImportPartsNeedSetup;
            var last = parts.Count == 0 ? 0 : parts.Max(p => p.Position);
            db.AddRange(fresh.Select((name, i) => new Part(name, last + i + 1, now)));
        }
        var (unitsCreated, unitsExisting) = (0, 0);
        foreach (var key in rows.Select(r => (r.Part, r.Block, r.Number)).Distinct())
        {
            if (units.ContainsKey(key)) { unitsExisting++; continue; }
            var created = Unit.Create(key.Block, key.Number, now, key.Part);
            if (!created.IsSuccess) return created.Error!;
            units[key] = created.Value!;
            db.Add(created.Value!);
            unitsCreated++;
        }

        var people = rows.Where(r => r.Person is RosterPerson.New or RosterPerson.Known).ToList();
        // The line that carries the name comes first, so the person is registered with it.
        var entries = people.OrderBy(r => r.Name.Length == 0).Select(r => new ResidentEntry(r.Name, r.Email, r.PhoneCounts ? r.Phone : null)).ToList();
        var phones = people.Where(r => r.PhoneCounts).GroupBy(r => r.Email).ToDictionary(g => g.Key, g => g.First().Phone);
        var registered = await registry.RegisterAsync(
            [.. entries.DistinctBy(e => e.Email).Select(e => e with { Phone = phones.GetValueOrDefault(e.Email) })], ct);

        var occupancies = (await db.Set<Occupancy>().ToListAsync(ct)).ToDictionary(o => (o.UnitId, o.UserId));
        var (linksCreated, linksExisting) = (0, 0);
        foreach (var row in people)
        {
            var key = (units[(row.Part, row.Block, row.Number)].Id, registered[row.Email].UserId);
            if (occupancies.TryGetValue(key, out var occupancy))
            {
                if (row.KindGiven) occupancy.ChangeKind(row.Kind);
                if (!row.Problems.Contains(RosterProblem.Repeated)) linksExisting++;
                continue;
            }

            occupancies[key] = new Occupancy(key.Item1, key.Item2, row.Kind, now);
            db.Add(occupancies[key]);
            linksCreated++;
        }

        await db.SaveChangesAsync(ct);
        return new RosterOutcome(
            unitsCreated, unitsExisting, registered.Values.Count(p => p.Added), registered.Values.Count(p => !p.Added),
            linksCreated, linksExisting, rows.Count(r => r.Person == RosterPerson.LeftOut));
    }

    /// <summary>
    ///     Returns the lines of the sheets when every sheet has a header a program can follow.
    /// </summary>
    /// <remarks>
    ///     In a workbook with more than one sheet, the name of each sheet is taken as the part of the building of
    ///     its lines, unless the team said the part or the sheet has a column for it.
    /// </remarks>
    private static List<RosterLine>? FromTables(IReadOnlyList<Sheet> sheets, string? part)
    {
        List<RosterLine> lines = [];
        foreach (var sheet in sheets)
        {
            if (RosterTable.Read(sheet, part ?? (sheets.Count > 1 ? sheet.Name : null)) is not { } read) return null;
            lines.AddRange(read);
        }

        return lines;
    }

    /// <summary>
    ///     Returns the sheets as pieces of text small enough for one call each.
    /// </summary>
    /// <remarks>
    ///     Every piece after the first of a sheet starts with the top rows of that sheet, marked as context, so the
    ///     reader always sees the titles of the columns and reads each row only once.
    /// </remarks>
    private static List<string> Pieces(IReadOnlyList<Sheet> sheets)
    {
        List<string> pieces = [];
        foreach (var sheet in sheets)
        {
            var rows = sheet.Rows.Select(r => string.Join(" | ", r)).ToList();
            foreach (var (chunk, index) in rows.Chunk(RowsPerCall).Select((chunk, index) => (chunk, index)))
            {
                var text = new StringBuilder();
                if (sheet.Name.Length > 0) text.Append("Sheet: ").Append(sheet.Name).Append('\n');
                if (index > 0)
                {
                    text.Append(ContextMark).Append('\n');
                    foreach (var row in rows.Take(HeaderRows)) text.Append(row).Append('\n');
                }

                text.Append(RowsMark).Append('\n');
                foreach (var row in chunk) text.Append(row).Append('\n');
                pieces.Add(text.ToString());
            }
        }

        return pieces;
    }

    /// <summary>
    ///     Returns the PDF cut in files of a few pages, each with the text its pages carry, or <see langword="null" />
    ///     when the content is not a PDF that can be opened.
    /// </summary>
    private static List<(byte[] Pdf, string Text)>? Pages(byte[] pdf)
    {
        try
        {
            using var source = PdfDocument.Open(pdf);
            List<(byte[], string)> pieces = [];
            foreach (var group in Enumerable.Range(1, source.NumberOfPages).Chunk(PagesPerCall))
            {
                var part = new PdfDocumentBuilder();
                var text = new StringBuilder();
                foreach (var n in group)
                {
                    part.AddPage(source, n);
                    text.Append(source.GetPage(n).Text).Append('\n');
                }

                pieces.Add((part.Build(), text.ToString()));
            }

            return pieces;
        }
        catch (Exception e) when (e is not OutOfMemoryException)
        {
            return null;
        }
    }

    private static async Task<IReadOnlyList<RosterLine>?> AskAsync<T>(
        IReadOnlyList<T> pieces, Func<T, CancellationToken, Task<IReadOnlyList<RosterLine>?>> ask, CancellationToken ct)
    {
        using var gate = new SemaphoreSlim(ParallelCalls);
        var answers = await Task.WhenAll(pieces.Select(async piece =>
        {
            await gate.WaitAsync(ct);
            try { return await ask(piece, ct); }
            finally { gate.Release(); }
        }));

        return answers.Any(a => a is null) ? null : [.. answers.SelectMany(a => a!)];
    }
}
