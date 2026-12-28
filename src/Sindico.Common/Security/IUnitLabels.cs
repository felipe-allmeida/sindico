namespace Sindico.Common.Security;

/// <summary>
///     Represents how a unit is called: the part of the building, the block and the number.
/// </summary>
/// <param name="Part">The part of the building, or an empty text in a building that is a single condo.</param>
/// <param name="Block">The block, or an empty text when the building has none.</param>
/// <param name="Number">The number of the unit.</param>
public sealed record UnitName(string Part, string Block, string Number)
{
    /// <summary>
    ///     Returns the part, the block and the number in one text, the ones that exist.
    /// </summary>
    public override string ToString() => string.Join(' ', new[] { Part, Block, Number }.Where(s => s.Length > 0));
}

/// <summary>
///     Tells which units of the condo of the current request each person is linked to.
/// </summary>
/// <remarks>
///     Declared here and implemented by the units module, so that the management team reads the unit beside what a
///     person asked without another module referencing it. Which unit a person lives in is personal data: only what
///     the team reads uses this.
/// </remarks>
public interface IUnitLabels
{
    /// <summary>
    ///     Returns the units of each of the given people, in the order the units were created.
    /// </summary>
    /// <param name="userIds">The people, taken from records of the condo and never from the request.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>The units of each person linked to one; a person without a unit is absent.</returns>
    Task<IReadOnlyDictionary<Guid, IReadOnlyList<UnitName>>> OfPeopleAsync(IReadOnlyCollection<Guid> userIds, CancellationToken ct);
}
