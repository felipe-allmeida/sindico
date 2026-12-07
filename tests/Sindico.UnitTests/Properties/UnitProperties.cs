using Sindico.Identity.Domain;
using Sindico.Units.Domain;
using Sindico.Units.Endpoints.Units.ListUnits;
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
}
