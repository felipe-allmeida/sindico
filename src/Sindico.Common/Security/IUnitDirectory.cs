namespace Sindico.Common.Security;

/// <summary>
///     Lists the units of the condo of the current request with the people linked to each one.
/// </summary>
/// <remarks>
///     Declared here and implemented by the units module, so that other modules can tell who speaks for a unit
///     without referencing it. Only identifiers leave: names and labels belong to the modules that hold them.
/// </remarks>
public interface IUnitDirectory
{
    /// <summary>
    ///     Returns whether the unit exists in the current condo.
    /// </summary>
    Task<bool> ExistsAsync(Guid unitId, CancellationToken ct);

    /// <summary>
    ///     Returns every unit of the condo, the ones without anybody included, in the order they were created.
    /// </summary>
    Task<IReadOnlyList<UnitPeople>> AllAsync(CancellationToken ct);
}

/// <summary>
///     Represents a unit and the people linked to it.
/// </summary>
/// <param name="UnitId">The unit.</param>
/// <param name="Part">The part of the building, or an empty text in a building that is a single condo.</param>
/// <param name="People">The people linked to the unit.</param>
public sealed record UnitPeople(Guid UnitId, string Part, IReadOnlyList<UnitPerson> People);

/// <param name="IsOwner">Whether the person owns the unit.</param>
/// <param name="ShortStay">Whether the person only runs the unit as a short-stay rental for its owner.</param>
public sealed record UnitPerson(Guid UserId, bool IsOwner, bool ShortStay);
