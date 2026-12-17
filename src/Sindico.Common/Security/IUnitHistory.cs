namespace Sindico.Common.Security;

/// <summary>
///     Answers whether a module recorded something that belongs to a unit of the condo of the current request.
/// </summary>
/// <remarks>
///     Declared here and implemented by every module that records something for a unit or for its people: requests,
///     bookings, votes and payments. A unit that any of them answers for is kept, so its history is never lost.
/// </remarks>
public interface IUnitHistory
{
    /// <summary>
    ///     Returns whether the module recorded something for the unit or for the people linked to it.
    /// </summary>
    /// <param name="unit">The unit.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns><see langword="true" /> when the unit has history in the module.</returns>
    Task<bool> HasAnyAsync(UnitRecord unit, CancellationToken ct);
}

/// <summary>
///     Represents a unit as the other modules see it.
/// </summary>
/// <param name="UnitId">The unit.</param>
/// <param name="Number">The number of the unit, normalized, such as <c>101</c>.</param>
/// <param name="People">The people linked to the unit.</param>
public sealed record UnitRecord(Guid UnitId, string Number, IReadOnlyList<Guid> People);
