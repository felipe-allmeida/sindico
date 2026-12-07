namespace Sindico.Common.Security;

/// <summary>
///     Counts the units of every condo, for the administrator of the service.
/// </summary>
public interface IUnitCensus
{
    /// <summary>
    ///     Returns how many units each condo has; condos without units are absent.
    /// </summary>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>The number of units by condo identifier.</returns>
    Task<IReadOnlyDictionary<Guid, int>> PerCondoAsync(CancellationToken ct);
}
