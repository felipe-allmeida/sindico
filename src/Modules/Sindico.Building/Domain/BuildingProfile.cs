using Sindico.Common.Audit;
using Sindico.Common.Tenancy;

namespace Sindico.Building.Domain;

/// <summary>
///     Represents what the building has that decides which items of the obligation catalog apply to it.
/// </summary>
/// <remarks>
///     One per condo, changed only by the team. It is the start of the sheet of the building: counts, address and
///     year of construction are still to come.
/// </remarks>
public sealed class BuildingProfile : ITenantOwned, IChangeTracked
{
    private BuildingProfile() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public bool HasElevator { get; private set; }
    public bool HasPipedGas { get; private set; }
    public bool HasGenerator { get; private set; }
    public bool HasPool { get; private set; }

    /// <summary>
    ///     Gets whether the condo hires employees of its own, which brings the labour programs.
    /// </summary>
    public bool HasOwnStaff { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }

    /// <summary>
    ///     Gets the answers as the flags the catalog reads.
    /// </summary>
    public Equipment Equipment =>
        (HasElevator ? Equipment.Elevator : Equipment.None) | (HasPipedGas ? Equipment.PipedGas : Equipment.None)
        | (HasGenerator ? Equipment.Generator : Equipment.None) | (HasPool ? Equipment.Pool : Equipment.None)
        | (HasOwnStaff ? Equipment.OwnStaff : Equipment.None);

    /// <summary>
    ///     Creates the profile of the condo, with every answer no.
    /// </summary>
    public static BuildingProfile Create(DateTimeOffset now) => new() { Id = Guid.CreateVersion7(), CreatedAt = now };

    /// <summary>
    ///     Replaces every answer.
    /// </summary>
    public void Change(bool elevator, bool pipedGas, bool generator, bool pool, bool ownStaff) =>
        (HasElevator, HasPipedGas, HasGenerator, HasPool, HasOwnStaff) = (elevator, pipedGas, generator, pool, ownStaff);
}
