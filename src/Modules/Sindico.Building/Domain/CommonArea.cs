using Sindico.Common.Audit;
using Sindico.Common.Results;
using Sindico.Common.Tenancy;

namespace Sindico.Building.Domain;

/// <summary>
///     Represents a shared space of the building, such as the gym or the party room, as the management team
///     describes it to residents.
/// </summary>
/// <remarks>
///     It holds what the convention leaves to the management team: the opening hours, how many people fit, whether
///     the space has to be booked and the rules of use. A removed area stops being listed, and its row stays for
///     the record.
/// </remarks>
public sealed class CommonArea : ITenantOwned, IChangeTracked
{
    public const int NameMaxLength = 80;
    public const int HoursMaxLength = 200;
    public const int RulesMaxLength = 2000;
    public const int MaxCapacity = 10_000;

    private CommonArea() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public string Name { get; private set; } = "";

    /// <summary>
    ///     Gets the opening hours as the team wrote them, such as "Every day, from 6 am to 11 pm".
    /// </summary>
    public string Hours { get; private set; } = "";

    /// <summary>
    ///     Gets how many people fit, or <see langword="null" /> when there is no limit to tell.
    /// </summary>
    public int? Capacity { get; private set; }

    public bool NeedsBooking { get; private set; }
    public string Rules { get; private set; } = "";
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset? RemovedAt { get; private set; }

    public bool IsRemoved => RemovedAt is not null;

    public static Result<CommonArea> Create(string? name, string? hours, int? capacity, bool needsBooking, string? rules, DateTimeOffset now)
    {
        var area = new CommonArea { Id = Guid.CreateVersion7(), CreatedAt = now };
        return area.Change(name, hours, capacity, needsBooking, rules) is { } error ? error : area;
    }

    public Error? Change(string? name, string? hours, int? capacity, bool needsBooking, string? rules)
    {
        if (IsRemoved) return BuildingErrors.AreaNotFound;
        var n = (name ?? "").Trim();
        if (n.Length == 0) return BuildingErrors.AreaNameRequired;
        if (n.Length > NameMaxLength) return BuildingErrors.AreaNameTooLong;
        var h = (hours ?? "").Trim();
        if (h.Length > HoursMaxLength) return BuildingErrors.AreaHoursTooLong;
        var r = (rules ?? "").Trim();
        if (r.Length > RulesMaxLength) return BuildingErrors.AreaRulesTooLong;
        if (capacity is < 1 or > MaxCapacity) return BuildingErrors.AreaCapacityInvalid;

        (Name, Hours, Capacity, NeedsBooking, Rules) = (n, h, capacity, needsBooking, r);
        return null;
    }

    public Error? Remove(DateTimeOffset now)
    {
        if (IsRemoved) return BuildingErrors.AreaNotFound;
        RemovedAt = now;
        return null;
    }
}
