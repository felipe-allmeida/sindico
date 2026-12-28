using Sindico.Identity.Domain;
using Sindico.Units.Domain;
using Sindico.Units.Endpoints.Units;
using FsCheck.Xunit;

namespace Sindico.UnitTests.Properties;

public class UnitProperties
{
    private static readonly DateTimeOffset Now = new(2026, 12, 7, 12, 0, 0, TimeSpan.Zero);

    /// <summary>
    ///     Verifies that normalizing a label twice gives the same result as normalizing it once.
    /// </summary>
    [Property]
    public bool Normalizing_a_label_is_idempotent(string? label)
    {
        var once = UnitLabel.Normalize(label);
        return UnitLabel.Normalize(once) == once;
    }

    [Property]
    public bool A_normalized_label_has_no_outer_or_double_spaces_and_no_lower_case(string? label)
    {
        var n = UnitLabel.Normalize(label);
        return n == n.Trim() && !n.Contains("  ") && n == n.ToUpperInvariant();
    }

    /// <summary>
    ///     Verifies that a created unit always has a number and never exceeds the label length.
    /// </summary>
    [Property]
    public bool A_created_unit_always_has_a_valid_label(string? block, string? number)
    {
        var created = Unit.Create(block, number, Now);
        return !created.IsSuccess
               || (created.Value!.Number.Length is > 0 and <= Unit.LabelMaxLength && created.Value.Block.Length <= Unit.LabelMaxLength);
    }

    [Property]
    public bool Unit_number_order_is_antisymmetric_and_puts_smaller_numbers_first(uint a, uint b, string? x, string? y)
    {
        var c = UnitNumberComparer.Instance;
        var bySize = a == b || Math.Sign(c.Compare(a.ToString(), b.ToString())) == Math.Sign(a.CompareTo(b));
        return bySize && Math.Sign(c.Compare(x, y)) == -Math.Sign(c.Compare(y, x));
    }

    /// <summary>
    ///     Verifies that nobody gives a role with more permissions than their own.
    /// </summary>
    [Property]
    public bool Nobody_grants_a_role_above_their_own(Role actor, Role target)
    {
        if (!Enum.IsDefined(actor) || !Enum.IsDefined(target)) return true;
        return !RolePermissions.CanGrant(actor, target)
               || RolePermissions.Of(target).IsSubsetOf(RolePermissions.Of(actor));
    }

    /// <summary>
    ///     Verifies that a range read by floor has the same units on every floor and that each one is read back on
    ///     the floor it was created for.
    /// </summary>
    [Property]
    public bool A_range_by_floor_has_the_same_units_on_every_floor(byte firstFloor, byte floors, byte firstUnit, byte units)
    {
        var (floor, count, start, each) = (1 + firstFloor % 40, 2 + floors % 30, 1 + firstUnit % 40, 1 + units % 50);
        var last = Math.Min(start + each - 1, 99);
        var range = UnitRange.Read("A", $"{floor * 100 + start}", $"{(floor + count - 1) * 100 + last}", RangeMode.Floor, null).Value!;

        return range.Mode == RangeMode.Floor && range.Floors.Count == count
               && range.Floors.All(f => f.Numbers.Count == last - start + 1 && f.Numbers.All(n => FloorPlan.GroupOf(n, false) == $"f{f.Floor}"));
    }

    /// <summary>
    ///     Verifies that a range never describes more units than the limit, whatever is typed.
    /// </summary>
    [Property]
    public bool A_range_never_goes_over_the_limit(string? blocks, string? first, string? last, bool sequence, string? missing)
    {
        var range = UnitRange.Read(blocks, first, last, sequence ? RangeMode.Sequence : RangeMode.Floor, missing);
        return !range.IsSuccess || (long)range.Value!.Numbers.Count * range.Value.Blocks.Count <= UnitRange.MaxUnits;
    }

    /// <summary>
    ///     Verifies that every number belongs to one group and that numbers that run on never get a floor.
    /// </summary>
    [Property]
    public bool Running_numbers_never_get_a_floor(uint number)
    {
        var group = FloorPlan.GroupOf($"{number % 1_000_000}", runsOn: true);
        return group.Length > 0 && group[0] == FloorPlan.Range;
    }
}
