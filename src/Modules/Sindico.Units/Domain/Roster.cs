using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using Sindico.Common.Files;
using Sindico.Common.Import;
using Sindico.Common.Results;
using Sindico.Common.Security;

namespace Sindico.Units.Domain;

/// <summary>
///     Provides the plain form of a text of a roster, used to compare headers and words whatever their accents.
/// </summary>
public static class RosterText
{
    /// <summary>
    ///     Returns the text in lower case, without accents, with anything that is not a letter or a digit turned
    ///     into a single space.
    /// </summary>
    public static string Plain(string? text)
    {
        var builder = new StringBuilder();
        foreach (var c in (text ?? "").Normalize(NormalizationForm.FormKD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark) continue;
            builder.Append(char.IsLetterOrDigit(c) ? char.ToLowerInvariant(c) : ' ');
        }

        return string.Join(' ', builder.ToString().Split(' ', StringSplitOptions.RemoveEmptyEntries));
    }

    /// <summary>
    ///     Returns the text trimmed and with single spaces.
    /// </summary>
    public static string Clean(string? text) => string.Join(' ', (text ?? "").Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
}

/// <summary>
///     Reads how a person relates to a unit from the words a roster uses.
/// </summary>
public static class RosterKinds
{
    // Plain words, without accents: they are compared with RosterText.Plain.
    private static readonly (string Word, ResidentKind Kind)[] Words =
    [
        ("propriet", ResidentKind.Owner), ("owner", ResidentKind.Owner), ("dono", ResidentKind.Owner), ("titular", ResidentKind.Owner),
        ("inquilin", ResidentKind.Tenant), ("locatari", ResidentKind.Tenant), ("tenant", ResidentKind.Tenant),
        ("operador", ResidentKind.Operator), ("operator", ResidentKind.Operator), ("temporada", ResidentKind.Operator),
        ("anfitri", ResidentKind.Operator), ("airbnb", ResidentKind.Operator),
        ("morador", ResidentKind.Dweller), ("residente", ResidentKind.Dweller), ("dweller", ResidentKind.Dweller),
        ("dependente", ResidentKind.Dweller), ("familiar", ResidentKind.Dweller),
    ];

    /// <summary>
    ///     Returns whether the text names a kind, either by the exact name or by a word people use for it.
    /// </summary>
    public static bool TryParse(string? text, out ResidentKind kind)
    {
        if (EnumName.TryParse(text?.Trim(), out kind)) return true;
        var plain = RosterText.Plain(text);
        foreach (var (word, match) in Words)
        {
            if (!plain.Contains(word, StringComparison.Ordinal)) continue;
            kind = match;
            return true;
        }

        kind = default;
        return false;
    }
}

/// <summary>
///     Reads a roster from a sheet whose header names its columns in words a program can recognize.
/// </summary>
/// <remarks>
///     A sheet is only read this way when it is unambiguous: one column for the unit, at most one for the name and
///     one for the e-mail. Two name columns, such as one for the owner and one for the tenant, mean two people per
///     row, and that sheet is left for the reader that understands free text.
/// </remarks>
public static partial class RosterTable
{
    /// <summary>
    ///     The number of rows from the top where the header is looked for.
    /// </summary>
    public const int HeaderSearchRows = 20;

    private enum Column { Number, Block, Part, Name, Kind, Email, Phone }

    // Plain words, without accents: headers are compared with RosterText.Plain.
    private static readonly Dictionary<string, Column> Headers = Names(
        (Column.Number, ["unidade", "unidades", "unid", "und", "apto", "apartamento", "apt", "ap", "unit", "numero", "num", "n", "no", "sala", "loja", "economia", "numero da unidade", "numero do apartamento"]),
        (Column.Block, ["bloco", "torre", "block", "tower", "edificio"]),
        (Column.Part, ["parte", "parte do predio", "condominio", "subcondominio", "setor", "part"]),
        (Column.Name, ["nome", "nome completo", "name", "pessoa", "responsavel", "condomino", "proprietario", "proprietarios", "nome do proprietario", "morador", "moradores", "nome do morador", "inquilino", "inquilinos", "locatario", "titular", "operador"]),
        (Column.Kind, ["papel", "tipo", "vinculo", "relacao", "condicao", "perfil", "categoria", "tipo de morador", "role", "kind"]),
        (Column.Email, ["email", "e mail", "emails", "e mails", "mail", "correio eletronico"]),
        (Column.Phone, ["celular", "telefone", "telefones", "fone", "whatsapp", "whats", "contato", "tel", "cel", "telefone celular", "celular whatsapp", "phone", "mobile"]));

    private static readonly string[] MobileWords = ["cel", "whats", "mobile"];

    /// <summary>
    ///     Returns the lines of the sheet, or <see langword="null" /> when its header is not understood.
    /// </summary>
    /// <param name="sheet">The sheet as rows of text.</param>
    /// <param name="defaultPart">The part of the building for lines that name none.</param>
    public static IReadOnlyList<RosterLine>? Read(Sheet sheet, string? defaultPart)
    {
        for (var i = 0; i < Math.Min(sheet.Rows.Count, HeaderSearchRows); i++)
        {
            if (Map(sheet.Rows[i]) is { } map) return Lines(sheet.Rows.Skip(i + 1), map, sheet.Rows[i], defaultPart);
        }

        return null;
    }

    private static Dictionary<Column, List<int>>? Map(IReadOnlyList<string> header)
    {
        Dictionary<Column, List<int>> map = [];
        for (var i = 0; i < header.Count; i++)
        {
            if (!Headers.TryGetValue(RosterText.Plain(header[i]), out var column)) continue;
            if (!map.TryGetValue(column, out var at)) map[column] = at = [];
            at.Add(i);
        }

        if (!map.ContainsKey(Column.Number)) return null;
        if (map.Any(c => c.Key != Column.Phone && c.Value.Count > 1)) return null;
        var everyCellKnown = map.Values.Sum(v => v.Count) == header.Count(c => c.Length > 0);
        return map.ContainsKey(Column.Name) || map.ContainsKey(Column.Email) || everyCellKnown ? map : null;
    }

    private static List<RosterLine> Lines(IEnumerable<IReadOnlyList<string>> rows, Dictionary<Column, List<int>> map, IReadOnlyList<string> header, string? defaultPart)
    {
        // A name column called "Proprietário" or "Inquilino" says the kind of everyone in it.
        var impliedKind = map.TryGetValue(Column.Name, out var names) && RosterKinds.TryParse(header[names[0]], out var kind) ? kind.ToString() : null;
        // With a land line and a mobile side by side, the mobile is the one WhatsApp knows.
        var phones = map.GetValueOrDefault(Column.Phone, []).OrderBy(i => MobileWords.Any(RosterText.Plain(header[i]).Contains) ? 0 : 1).ToList();

        List<RosterLine> lines = [];
        (string Part, string Block, string Number)? last = null;
        foreach (var row in rows)
        {
            string Cell(Column column) => map.TryGetValue(column, out var at) && at[0] < row.Count ? row[at[0]] : "";

            var number = UnitNumber(Cell(Column.Number));
            var (name, email) = (Cell(Column.Name), Cell(Column.Email));
            var phone = phones.Where(i => i < row.Count).Select(i => row[i]).FirstOrDefault(p => p.Length > 0) ?? "";
            if (number.Length == 0 && name.Length == 0 && email.Length == 0 && phone.Length == 0) continue;
            // A header repeated at the top of each printed page is not a unit.
            if (Headers.ContainsKey(RosterText.Plain(Cell(Column.Number)))) continue;

            var unit = (Part: Cell(Column.Part), Block: Cell(Column.Block), Number: number);
            // Merged cells leave the unit only in the first row of the people who share it.
            if (number.Length == 0 && last is { } above) unit = above;
            else last = unit;

            var kindText = Cell(Column.Kind);
            lines.Add(new RosterLine(
                unit.Part.Length > 0 ? unit.Part : defaultPart, unit.Block, unit.Number, name,
                kindText.Length > 0 ? kindText : impliedKind, email, phone));
        }

        return lines;
    }

    /// <summary>
    ///     Returns the number of a unit without the word that only says it is a unit, so "Apto 101" is "101".
    /// </summary>
    public static string UnitNumber(string cell)
    {
        var match = UnitWord().Match(cell);
        return match.Success ? match.Groups["number"].Value.Trim() : cell.Trim();
    }

    [GeneratedRegex(@"^\s*(apartamento|apto|apt|ap|unidade|unid|und)\b\.?\s*(n[ºo°]?\.?\s+)?(?<number>\S.*)$", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex UnitWord();

    private static Dictionary<string, Column> Names(params (Column Column, string[] Names)[] columns) =>
        columns.SelectMany(c => c.Names.Select(n => (n, c.Column))).ToDictionary(x => x.n, x => x.Column);
}

/// <summary>
///     Names what was found wrong or doubtful in one line of a roster.
/// </summary>
public enum RosterProblem
{
    /// <summary>
    ///     The line has no unit number. The line cannot be saved.
    /// </summary>
    NumberRequired,
    /// <summary>
    ///     The part, the block or the number is too long. The line cannot be saved.
    /// </summary>
    LabelTooLong,
    /// <summary>
    ///     A person who is not in the condo yet has no name. The line cannot be saved.
    /// </summary>
    NameRequired,
    /// <summary>
    ///     The e-mail is not an e-mail address. The line cannot be saved.
    /// </summary>
    InvalidEmail,
    /// <summary>
    ///     The line names a person without an e-mail, so only the unit is saved.
    /// </summary>
    NoEmail,
    /// <summary>
    ///     The phone is not a phone number, so the person is saved without it.
    /// </summary>
    InvalidPhone,
    /// <summary>
    ///     The phone belongs to another person, so this person is saved without it.
    /// </summary>
    PhoneTaken,
    /// <summary>
    ///     The kind of resident was not understood, so the person is saved as owner.
    /// </summary>
    UnknownKind,
    /// <summary>
    ///     The same person and unit appear in an earlier line.
    /// </summary>
    Repeated,
    /// <summary>
    ///     The reader said it was unsure about the line.
    /// </summary>
    Unsure,
    /// <summary>
    ///     The e-mail or the phone was not found, as written, in the file.
    /// </summary>
    Unverified,
}

/// <summary>
///     Says what happens to the person of a line when the roster is saved.
/// </summary>
public enum RosterPerson
{
    /// <summary>
    ///     The line names no person.
    /// </summary>
    None,
    /// <summary>
    ///     The line names a person who cannot be registered, for lack of a valid e-mail.
    /// </summary>
    LeftOut,
    /// <summary>
    ///     The person enters the condo.
    /// </summary>
    New,
    /// <summary>
    ///     The person is already in the condo.
    /// </summary>
    Known,
}

/// <summary>
///     Represents one line of a roster after it was checked against the condo.
/// </summary>
/// <param name="KindGiven">Whether the line said the kind, instead of it being taken as owner.</param>
/// <param name="UnitExists">Whether the unit is already registered.</param>
/// <param name="LinkExists">Whether the person is already linked to the unit.</param>
public sealed record CheckedLine(
    string Part, string Block, string Number, string Name, ResidentKind Kind, bool KindGiven, string Email, string Phone,
    string Note, bool Unverified, bool UnitExists, RosterPerson Person, bool LinkExists, IReadOnlyList<RosterProblem> Problems)
{
    /// <summary>
    ///     Gets a value indicating whether the line has a problem that keeps the roster from being saved.
    /// </summary>
    public bool Blocked => Problems.Any(RosterCheck.Blocks);

    /// <summary>
    ///     Gets a value indicating whether the phone of the line is saved with the person.
    /// </summary>
    public bool PhoneCounts => Phone.Length > 0 && !Problems.Contains(RosterProblem.InvalidPhone) && !Problems.Contains(RosterProblem.PhoneTaken);
}

/// <summary>
///     Represents what the condo already has, as needed to check a roster.
/// </summary>
/// <param name="Units">The registered units, by part, block and number.</param>
/// <param name="Links">The units each person is linked to.</param>
public sealed record RosterContext(
    IReadOnlySet<(string Part, string Block, string Number)> Units,
    IReadOnlySet<((string Part, string Block, string Number) Unit, Guid UserId)> Links,
    KnownResidents People,
    Func<string?, string?> EmailOf,
    Func<string?, string?> PhoneKeyOf);

/// <summary>
///     Checks the lines of a roster: what is new, what the condo already has and what a person has to look at.
/// </summary>
public static class RosterCheck
{
    /// <summary>
    ///     Returns whether a problem keeps the roster from being saved until the line is corrected or removed.
    /// </summary>
    public static bool Blocks(RosterProblem problem) =>
        problem is RosterProblem.NumberRequired or RosterProblem.LabelTooLong or RosterProblem.NameRequired or RosterProblem.InvalidEmail;

    public static IReadOnlyList<CheckedLine> Check(IReadOnlyList<RosterLine> lines, RosterContext context)
    {
        // A person may be named in one line and only pointed at by the e-mail in the others.
        var named = lines.Where(l => RosterText.Clean(l.Name).Length > 0).Select(l => context.EmailOf(l.Email)).OfType<string>().ToHashSet();
        Dictionary<string, string> phoneOwners = [];
        HashSet<((string, string, string) Unit, string Person)> seen = [];

        List<CheckedLine> result = [];
        foreach (var line in lines)
        {
            var unit = (Part: PartLabel.Normalize(line.Part), Block: UnitLabel.Normalize(line.Block), Number: UnitLabel.Normalize(line.Number));
            var (name, emailText, phone) = (RosterText.Clean(line.Name), RosterText.Clean(line.Email), RosterText.Clean(line.Phone));
            var note = RosterText.Clean(line.Note);
            List<RosterProblem> problems = [];

            if (unit.Number.Length == 0) problems.Add(RosterProblem.NumberRequired);
            else if (unit.Number.Length > Unit.LabelMaxLength || unit.Block.Length > Unit.LabelMaxLength || unit.Part.Length > PartLabel.MaxLength)
                problems.Add(RosterProblem.LabelTooLong);

            var hasPerson = name.Length > 0 || emailText.Length > 0 || phone.Length > 0;
            var kindGiven = RosterKinds.TryParse(line.Kind, out var kind);
            if (!kindGiven)
            {
                kind = ResidentKind.Owner;
                if (hasPerson && RosterText.Clean(line.Kind).Length > 0) problems.Add(RosterProblem.UnknownKind);
            }

            var (person, email, linked) = (RosterPerson.None, emailText, false);
            if (!hasPerson)
            {
            }
            else if (emailText.Length == 0)
            {
                person = RosterPerson.LeftOut;
                problems.Add(RosterProblem.NoEmail);
            }
            else if (context.EmailOf(emailText) is not { } address)
            {
                person = RosterPerson.LeftOut;
                problems.Add(RosterProblem.InvalidEmail);
            }
            else
            {
                email = address;
                var known = context.People.ByEmail.TryGetValue(address, out var userId);
                person = known ? RosterPerson.Known : RosterPerson.New;
                if (!known && !named.Contains(address)) problems.Add(RosterProblem.NameRequired);
                linked = known && context.Links.Contains((unit, userId));

                if (phone.Length > 0)
                {
                    if (context.PhoneKeyOf(phone) is not { } key) problems.Add(RosterProblem.InvalidPhone);
                    else if (context.People.ByPhoneKey.TryGetValue(key, out var owner) && (!known || owner != userId)) problems.Add(RosterProblem.PhoneTaken);
                    else if (phoneOwners.TryGetValue(key, out var first) && first != address) problems.Add(RosterProblem.PhoneTaken);
                    else phoneOwners[key] = address;
                }
            }

            if (unit.Number.Length > 0 && !seen.Add((unit, person is RosterPerson.New or RosterPerson.Known ? email : ""))
                && person != RosterPerson.LeftOut)
                problems.Add(RosterProblem.Repeated);
            if (note.Length > 0) problems.Add(RosterProblem.Unsure);
            if (line.Unverified) problems.Add(RosterProblem.Unverified);

            result.Add(new CheckedLine(unit.Part, unit.Block, unit.Number, name, kind, kindGiven, email, phone, note, line.Unverified,
                context.Units.Contains(unit), person, linked, problems));
        }

        return result;
    }
}

/// <summary>
///     Marks the lines whose e-mail or phone is not in the text they were read from.
/// </summary>
/// <remarks>
///     A language model may write an address that looks right and is not in the file. The check is literal: the
///     e-mail has to be in the text, and so do the last eight digits of the phone.
/// </remarks>
public static class RosterEvidence
{
    public const int PhoneTailLength = 8;

    public static IReadOnlyList<RosterLine> Mark(IReadOnlyList<RosterLine> lines, string source)
    {
        var compact = new string([.. source.Where(c => !char.IsWhiteSpace(c)).Select(char.ToLowerInvariant)]);
        var digits = new string([.. source.Where(char.IsAsciiDigit)]);
        return [.. lines.Select(line => Found(line.Email, compact, e => e.ToLowerInvariant()) && Found(line.Phone, digits, Tail) ? line : line with { Unverified = true })];
    }

    private static bool Found(string? value, string source, Func<string, string> form)
    {
        var text = new string([.. (value ?? "").Where(c => !char.IsWhiteSpace(c))]);
        return text.Length == 0 || source.Contains(form(text), StringComparison.Ordinal);
    }

    private static string Tail(string phone)
    {
        var digits = new string([.. phone.Where(char.IsAsciiDigit)]);
        return digits.Length <= PhoneTailLength ? digits : digits[^PhoneTailLength..];
    }
}
