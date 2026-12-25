using System.Globalization;

namespace Sindico.Units.Domain;

/// <summary>
///     Reads the floor of a unit from its number, to draw a tower one floor per line.
/// </summary>
/// <remarks>
///     <para>The last two digits count the units of a floor and what comes before them is the floor: 101 is on the
///     1st and 1017 on the 10th.</para>
///     <para>Numbers that run on, as houses from 1 to 180, have no floor and are split in ranges of
///     <see cref="RangeSize" />. A tower is read that way when one of its numbers ends in 00, which no floor has, and
///     so is any number under 100.</para>
///     <para>A number that follows neither, such as "COB 1" or "101A", has no group.</para>
/// </remarks>
public static class FloorPlan
{
    public const int RangeSize = 50;

    /// <summary>The start of the key of a floor, followed by its number.</summary>
    public const char Floor = 'f';

    /// <summary>The start of the key of a range of running numbers, followed by its index from zero.</summary>
    public const char Range = 'r';

    /// <summary>
    ///     Returns whether the numbers of a tower run on instead of following the floors.
    /// </summary>
    public static bool RunsOn(IEnumerable<string> numbers) => numbers.Any(n => n.Length >= 2 && n.EndsWith("00", StringComparison.Ordinal) && n.All(char.IsAsciiDigit));

    /// <summary>
    ///     Returns the key of the group a number belongs to in its tower: <c>f3</c> for the 3rd floor, <c>r0</c> for
    ///     the first range of running numbers, or an empty text for a number with no pattern.
    /// </summary>
    /// <param name="number">The normalized number of the unit.</param>
    /// <param name="runsOn">Whether the numbers of the tower run on (<see cref="RunsOn" />).</param>
    public static string GroupOf(string number, bool runsOn)
    {
        if (number.Length == 0 || number.Length > 9 || !number.All(char.IsAsciiDigit)) return "";
        var value = int.Parse(number, CultureInfo.InvariantCulture);
        if (runsOn || value < 100) return Range + ((Math.Max(value, 1) - 1) / RangeSize).ToString(CultureInfo.InvariantCulture);
        return Floor + (value / 100).ToString(CultureInfo.InvariantCulture);
    }
}

/// <summary>
///     Tells who lives in a unit from how each person is linked to it.
/// </summary>
public static class Residence
{
    /// <summary>
    ///     Returns whether a person linked to a unit lives in it.
    /// </summary>
    /// <param name="kind">How the person is linked.</param>
    /// <param name="all">How every person of the unit is linked.</param>
    /// <remarks>
    ///     A deduction, not a record: with a tenant or a short-stay operator in the unit, its owner does not live
    ///     there.
    /// </remarks>
    public static bool LivesHere(ResidentKind kind, IEnumerable<ResidentKind> all) =>
        kind != ResidentKind.Owner || !all.Any(k => k is ResidentKind.Tenant or ResidentKind.Operator);

    /// <summary>
    ///     Returns the place of a kind in the list of the people of a unit: who rents or runs it first, then the owner
    ///     and who lives with them.
    /// </summary>
    public static int Order(ResidentKind kind) => kind switch
    {
        ResidentKind.Tenant => 0,
        ResidentKind.Operator => 1,
        ResidentKind.Owner => 2,
        _ => 3,
    };
}
