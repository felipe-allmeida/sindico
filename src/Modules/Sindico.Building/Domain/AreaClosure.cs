using Sindico.Common.Audit;
using Sindico.Common.Results;
using Sindico.Common.Tenancy;

namespace Sindico.Building.Domain;

/// <summary>
///     Represents the days a common area is closed for a while, such as for works, cleaning or maintenance.
/// </summary>
/// <remarks>
///     Nobody books the area on those days, whatever its hours. A closure that is reopened before its last day ends
///     on the day before the reopening, and one that had not started loses its row.
/// </remarks>
public sealed class AreaClosure : ITenantOwned, IChangeTracked
{
    public const int ReasonMaxLength = 80;

    private AreaClosure() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid AreaId { get; private set; }
    public DateOnly FirstDay { get; private set; }
    public DateOnly LastDay { get; private set; }

    /// <summary>
    ///     Gets why the area is closed, as the team wrote it, or an empty text.
    /// </summary>
    public string Reason { get; private set; } = "";

    public DateTimeOffset CreatedAt { get; private set; }

    /// <summary>
    ///     Returns the closure of an area from a day to another, both closed.
    /// </summary>
    /// <param name="today">The date at the building: a closure does not end before it.</param>
    public static Result<AreaClosure> Create(Guid areaId, DateOnly firstDay, DateOnly lastDay, string? reason, DateOnly today, DateTimeOffset now)
    {
        var closure = new AreaClosure { Id = Guid.CreateVersion7(), AreaId = areaId, CreatedAt = now };
        return closure.Change(firstDay, lastDay, reason, today) is { } error ? error : closure;
    }

    /// <summary>
    ///     Changes the days and the reason of the closure.
    /// </summary>
    public Error? Change(DateOnly firstDay, DateOnly lastDay, string? reason, DateOnly today)
    {
        var why = (reason ?? "").Trim();
        if (lastDay < firstDay || lastDay < today) return BuildingErrors.ClosureDaysInvalid;
        if (why.Length > ReasonMaxLength) return BuildingErrors.ClosureReasonTooLong;
        (FirstDay, LastDay, Reason) = (firstDay, lastDay, why);
        return null;
    }

    /// <summary>
    ///     Returns whether the area is closed by this on a date.
    /// </summary>
    public bool Covers(DateOnly date) => FirstDay <= date && date <= LastDay;

    /// <summary>
    ///     Ends the closure so that the area is open again today.
    /// </summary>
    /// <returns>
    ///     <see langword="true" /> when the closure had started and now ends on the day before;
    ///     <see langword="false" /> when it had not started, and there is nothing of it left to keep.
    /// </returns>
    public bool Reopen(DateOnly today)
    {
        if (FirstDay >= today) return false;
        if (LastDay >= today) LastDay = today.AddDays(-1);
        return true;
    }
}
