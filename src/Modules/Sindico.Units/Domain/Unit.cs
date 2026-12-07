using Sindico.Common.Audit;
using Sindico.Common.Results;
using Sindico.Common.Tenancy;

namespace Sindico.Units.Domain;

/// <summary>
///     Represents an apartment, house or shop of the condo.
/// </summary>
/// <remarks>
///     A unit is identified inside the condo by its block and number. The block is empty in a condo with a single
///     building.
/// </remarks>
public sealed class Unit : ITenantOwned, IChangeTracked
{
    public const int LabelMaxLength = 20;

    private Unit() { }

    private Unit(string block, string number, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        Block = block;
        Number = number;
        CreatedAt = now;
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public string Block { get; private set; } = "";
    public string Number { get; private set; } = "";
    public DateTimeOffset CreatedAt { get; private set; }

    public static Result<Unit> Create(string? block, string? number, DateTimeOffset now)
    {
        var b = UnitLabel.Normalize(block);
        var n = UnitLabel.Normalize(number);
        if (n.Length == 0) return UnitErrors.NumberRequired;
        if (b.Length > LabelMaxLength || n.Length > LabelMaxLength) return UnitErrors.LabelTooLong;
        return new Unit(b, n, now);
    }
}

public static class UnitLabel
{
    /// <summary>
    ///     Returns the label in upper case, trimmed and with single spaces, so that "bloco a" and " Bloco  A " are
    ///     the same block.
    /// </summary>
    public static string Normalize(string? label) =>
        string.Join(' ', (label ?? "").Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries)).ToUpperInvariant();
}

public enum ResidentKind
{
    /// <summary>
    ///     The owner of the unit, whether living in it or not.
    /// </summary>
    Owner = 1,
    /// <summary>
    ///     A person who rents the unit.
    /// </summary>
    Tenant = 2,
    /// <summary>
    ///     A person who lives in the unit without owning or renting it, such as a relative.
    /// </summary>
    Dweller = 3,
}

/// <summary>
///     Links a person of the condo to a unit.
/// </summary>
public sealed class Occupancy : ITenantOwned, IChangeTracked
{
    private Occupancy() { }

    public Occupancy(Guid unitId, Guid userId, ResidentKind kind, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        UnitId = unitId;
        UserId = userId;
        Kind = kind;
        CreatedAt = now;
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid UnitId { get; private set; }
    public Guid UserId { get; private set; }
    public ResidentKind Kind { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }

    public void ChangeKind(ResidentKind kind) => Kind = kind;
}
