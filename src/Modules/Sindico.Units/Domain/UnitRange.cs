using System.Globalization;
using System.Text.RegularExpressions;
using Sindico.Common.Results;

namespace Sindico.Units.Domain;

/// <summary>
///     Specifies how the numbers between the first and the last unit of a range follow each other.
/// </summary>
public enum RangeMode
{
    /// <summary>The same numbers on every floor: 101 to 217 is 101 to 117 and 201 to 217.</summary>
    Floor = 1,

    /// <summary>Every number between the two: 101 to 217 is 117 numbers.</summary>
    Sequence = 2,
}

/// <summary>
///     Represents one line of what a range creates: a floor, or every number when they run on.
/// </summary>
/// <param name="Floor">The floor, or <see langword="null" /> when the numbers run on.</param>
/// <param name="Numbers">The numbers of the line, without the ones said not to exist.</param>
public sealed record RangeFloor(int? Floor, IReadOnlyList<string> Numbers);

/// <summary>
///     Represents the units a range describes, before anything is saved.
/// </summary>
/// <param name="Blocks">The towers or blocks; one with an empty name when the building has none.</param>
/// <param name="CanChooseMode">Whether the two ends can be read both by floor and in sequence.</param>
/// <param name="Mode">How they were read.</param>
/// <param name="Floors">What is created in each tower, line by line.</param>
/// <param name="Outside">The numbers said not to exist that are not in the range anyway.</param>
public sealed record UnitRange(
    IReadOnlyList<string> Blocks, bool CanChooseMode, RangeMode Mode, IReadOnlyList<RangeFloor> Floors, IReadOnlyList<string> Outside)
{
    /// <summary>The most units one range may describe, so that a typing mistake does not create a city.</summary>
    public const int MaxUnits = 20_000;

    /// <summary>The most numbers a range such as "1-12" typed in a list may stand for.</summary>
    public const int MaxListRange = 200;

    public const int MaxBlocks = 500;

    /// <summary>The numbers of one tower, in order.</summary>
    public IReadOnlyList<string> Numbers => [.. Floors.SelectMany(f => f.Numbers)];

    /// <summary>
    ///     Reads a range of units as the team types it.
    /// </summary>
    /// <param name="blocks">The towers: "A, B", "A-F" or "1-12"; nothing for a building without towers.</param>
    /// <param name="first">The first unit, such as "101" or "Loja 1".</param>
    /// <param name="last">The last unit, such as "1017" or "Loja 8".</param>
    /// <param name="mode">How to read the two ends when both ways are possible; by floor when not said.</param>
    /// <param name="missing">The numbers that do not exist: "113, 213" or "113-115".</param>
    /// <returns>The range, or the error in what was typed.</returns>
    /// <remarks>
    ///     From 101 to 1017 is ten floors of seventeen units. Only one reading is possible when the two ends are on
    ///     the same floor, are under 100 or start with a word, and then <paramref name="mode" /> is not looked at.
    /// </remarks>
    public static Result<UnitRange> Read(string? blocks, string? first, string? last, RangeMode? mode, string? missing)
    {
        if (End(first) is not { } a || End(last) is not { } b) return UnitErrors.RangeNeedsNumbers;
        if (a.Prefix != b.Prefix) return UnitErrors.RangePrefixDiffers;
        if (b.Number < a.Number) return UnitErrors.RangeBackwards;

        var towers = Towers(blocks);
        var (fa, fb, pa, pb) = (a.Number / 100, b.Number / 100, a.Number % 100, b.Number % 100);
        var canChoose = a.Prefix.Length == 0 && fa > 0 && fb > fa && pa > 0 && pb >= pa;
        var byFloor = canChoose && mode != RangeMode.Sequence;
        long perBlock = byFloor ? (long)(fb - fa + 1) * (pb - pa + 1) : (long)b.Number - a.Number + 1;
        if (perBlock * towers.Count > MaxUnits) return UnitErrors.TooMany;

        var gone = List(missing).ToHashSet();
        List<RangeFloor> floors = [];
        HashSet<string> all = [];
        if (byFloor)
        {
            for (var f = fa; f <= fb; f++)
            {
                var numbers = Enumerable.Range(pa, pb - pa + 1).Select(i => (f * 100 + i).ToString(CultureInfo.InvariantCulture)).ToList();
                all.UnionWith(numbers);
                floors.Add(new RangeFloor(f, [.. numbers.Where(n => !gone.Contains(n))]));
            }
        }
        else
        {
            var numbers = Enumerable.Range(a.Number, (int)perBlock)
                .Select(n => UnitLabel.Normalize((a.Prefix.Length == 0 ? "" : a.Prefix + " ") + n.ToString(CultureInfo.InvariantCulture))).ToList();
            all.UnionWith(numbers);
            floors.Add(new RangeFloor(null, [.. numbers.Where(n => !gone.Contains(n))]));
        }

        if (floors.Any(f => f.Numbers.Any(n => n.Length > Unit.LabelMaxLength)) || towers.Any(t => t.Length > Unit.LabelMaxLength))
            return UnitErrors.LabelTooLong;
        return new UnitRange(towers, canChoose, byFloor ? RangeMode.Floor : RangeMode.Sequence, floors, [.. gone.Where(n => !all.Contains(n)).Order(StringComparer.Ordinal)]);
    }

    /// <summary>
    ///     Reads a list of labels separated by commas, semicolons or line breaks, where "1-12" stands for every
    ///     number from 1 to 12.
    /// </summary>
    public static IReadOnlyList<string> List(string? text)
    {
        List<string> labels = [];
        foreach (var piece in (text ?? "").Split([',', ';', '\n'], StringSplitOptions.RemoveEmptyEntries).Select(UnitLabel.Normalize).Where(p => p.Length > 0))
        {
            var range = Regex.Match(piece, @"^(\d{1,6})\s*-\s*(\d{1,6})$", RegexOptions.CultureInvariant);
            var (from, to) = range.Success ? (int.Parse(range.Groups[1].Value, CultureInfo.InvariantCulture), int.Parse(range.Groups[2].Value, CultureInfo.InvariantCulture)) : (0, -1);
            if (range.Success && to >= from && to - from < MaxListRange) labels.AddRange(Enumerable.Range(from, to - from + 1).Select(n => n.ToString(CultureInfo.InvariantCulture)));
            else labels.Add(piece);
        }
        return [.. labels.Distinct()];
    }

    private static IReadOnlyList<string> Towers(string? text)
    {
        List<string> blocks = [];
        foreach (var piece in (text ?? "").Split([',', ';', '\n'], StringSplitOptions.RemoveEmptyEntries).Select(UnitLabel.Normalize).Where(p => p.Length > 0))
        {
            var letters = Regex.Match(piece, @"^([A-Z])\s*-\s*([A-Z])$", RegexOptions.CultureInvariant);
            if (letters.Success && letters.Groups[2].Value[0] >= letters.Groups[1].Value[0])
                for (var c = letters.Groups[1].Value[0]; c <= letters.Groups[2].Value[0]; c++) blocks.Add(c.ToString());
            else blocks.AddRange(List(piece));
        }
        var unique = blocks.Distinct().Take(MaxBlocks).ToList();
        return unique.Count == 0 ? [""] : unique;
    }

    private static (string Prefix, int Number)? End(string? text)
    {
        var match = Regex.Match(UnitLabel.Normalize(text), @"^(.*?)\s*(\d{1,6})$", RegexOptions.CultureInvariant);
        return match.Success ? (match.Groups[1].Value, int.Parse(match.Groups[2].Value, CultureInfo.InvariantCulture)) : null;
    }
}
