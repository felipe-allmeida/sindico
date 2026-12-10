using Sindico.Common.Files;
using Sindico.Common.Import;
using Sindico.Identity.Domain;
using Sindico.Units.Domain;
using FsCheck.Xunit;

namespace Sindico.UnitTests.Properties;

public class RosterProperties
{
    private static readonly RosterContext Empty = new(
        new HashSet<(string, string, string)>(), new HashSet<((string, string, string), Guid)>(),
        new KnownResidents(new Dictionary<string, Guid>(), new Dictionary<string, Guid>()),
        e => EmailAddress.LooksValid(e) ? EmailAddress.Normalize(e!) : null, Phone.Key);

    private static RosterLine[] Lines(string?[][]? rows) =>
        [.. (rows ?? []).Select(r => new RosterLine(At(r, 0), At(r, 1), At(r, 2), At(r, 3), At(r, 4), At(r, 5), At(r, 6), At(r, 7)))];

    private static string? At(string?[]? row, int index) => row is not null && index < row.Length ? row[index] : null;

    /// <summary>
    ///     Verifies that every line of a roster comes back checked, in order, whatever was written in it, and that a
    ///     line is blocked exactly when it has a problem that blocks.
    /// </summary>
    [Property]
    public bool Every_line_is_checked_and_blocked_only_by_a_blocking_problem(string?[][]? rows)
    {
        var lines = Lines(rows);
        var result = RosterCheck.Check(lines, Empty);
        return result.Count == lines.Length
               && result.Zip(lines).All(x => x.First.Number == UnitLabel.Normalize(x.Second.Number))
               && result.All(l => l.Blocked == l.Problems.Any(RosterCheck.Blocks) && l.Problems.Distinct().Count() == l.Problems.Count);
    }

    /// <summary>
    ///     Verifies that a line that is not blocked can always become a unit, and that a person who enters always
    ///     has a valid e-mail.
    /// </summary>
    [Property]
    public bool A_line_that_is_not_blocked_can_be_saved(string?[][]? rows)
    {
        return RosterCheck.Check(Lines(rows), Empty).Where(l => !l.Blocked).All(l =>
            Unit.Create(l.Block, l.Number, DateTimeOffset.UnixEpoch, l.Part).IsSuccess
            && (l.Person is not (RosterPerson.New or RosterPerson.Known) || EmailAddress.LooksValid(l.Email)));
    }

    /// <summary>
    ///     Verifies that checking the lines a check returned gives the same verdict: correcting nothing changes nothing.
    /// </summary>
    [Property]
    public bool Checking_what_was_checked_gives_the_same_problems(string?[][]? rows)
    {
        var first = RosterCheck.Check(Lines(rows), Empty);
        var again = RosterCheck.Check(
            [.. first.Select(l => new RosterLine(l.Part, l.Block, l.Number, l.Name, l.KindGiven ? l.Kind.ToString() : "", l.Email, l.Phone, l.Note, l.Unverified))], Empty);
        return first.Select(l => (l.Number, l.Email, l.Person)).SequenceEqual(again.Select(l => (l.Number, l.Email, l.Person)))
               && first.Zip(again).All(x => x.First.Problems.Where(p => p != RosterProblem.UnknownKind).SequenceEqual(x.Second.Problems));
    }

    /// <summary>
    ///     Verifies that any text read as CSV gives rows within the caps, without empty rows or cells with outer spaces.
    /// </summary>
    [Property]
    public bool Any_text_reads_as_rows_within_the_caps(string? text)
    {
        var rows = SheetReader.ReadCsv(text ?? "").Rows;
        return rows.Count <= SheetReader.MaxRows
               && rows.All(r => r.Count is > 0 and <= SheetReader.MaxColumns && r[^1].Length > 0 && r.All(c => c == c.Trim() && c.Length <= SheetReader.MaxCellLength));
    }
}
