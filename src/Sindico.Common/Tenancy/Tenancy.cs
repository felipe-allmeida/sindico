namespace Sindico.Common.Tenancy;

/// <summary>
///     Marks an entity that belongs to a single condo.
/// </summary>
/// <remarks>
///     Entities implementing this interface get the condo query filter and the write guard automatically. An
///     architecture test fails when a table neither implements it nor is listed as global.
/// </remarks>
public interface ITenantOwned
{
    Guid CondoId { get; }
}

public interface ITenantContext
{
    /// <summary>
    ///     Gets the identifier of the condo of the current request or job, or <see langword="null" /> when there is
    ///     none.
    /// </summary>
    /// <remarks>
    ///     Without a condo, filtered queries return no rows.
    /// </remarks>
    Guid? CondoId { get; }
}

public sealed class TenantContext : ITenantContext
{
    public Guid? CondoId { get; private set; }

    public void Set(Guid condoId)
    {
        if (condoId == Guid.Empty) throw new ArgumentException("The condo identifier is empty.", nameof(condoId));
        if (CondoId is { } current && current != condoId)
            throw new TenantViolationException("The condo of the current request cannot change once set.");
        CondoId = condoId;
    }
}

public sealed class TenantViolationException(string message) : InvalidOperationException(message);
