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
    ///     Gets the hours day by day as they are kept, one day per line, or an empty text while they were not told.
    /// </summary>
    public string HoursByDay { get; private set; } = "";

    /// <summary>
    ///     Gets the hours of the area day by day. While it has none, the hours are only the text the team wrote.
    /// </summary>
    public WeekHours Schedule => WeekHours.Parse(HoursByDay);

    /// <summary>
    ///     Gets how many people fit, or <see langword="null" /> when there is no limit to tell.
    /// </summary>
    public int? Capacity { get; private set; }

    /// <summary>
    ///     Gets whether the area is booked, and whether with the team or in a tool outside this system.
    /// </summary>
    public BookingMode Booking { get; private set; }

    public BookingPeriod BookingPeriod { get; private set; }

    /// <summary>
    ///     Gets the shifts as they are kept, one per line, each as name, start and end split by a bar.
    /// </summary>
    public string ShiftList { get; private set; } = "";

    /// <summary>
    ///     Gets whether the team confirms each booking made with it. When not, a free day or shift is confirmed at once.
    /// </summary>
    public bool BookingNeedsApproval { get; private set; } = true;

    /// <summary>
    ///     Gets how many bookings one person can hold in the area in a calendar month, or <see langword="null" /> for no limit.
    /// </summary>
    public int? BookingMaxPerMonth { get; private set; }

    public string BookingLink { get; private set; } = "";
    public string BookingNotes { get; private set; } = "";

    public bool NeedsBooking => Booking != BookingMode.None;

    public IReadOnlyList<AreaShift> Shifts =>
        [.. ShiftList.Split('\n', StringSplitOptions.RemoveEmptyEntries).Select(line => line.Split('|')).Select(p => AreaShift.Create(p[0], p[1], p[2]).Value!)];
    public string Rules { get; private set; } = "";
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset? RemovedAt { get; private set; }

    public bool IsRemoved => RemovedAt is not null;

    public static Result<CommonArea> Create(string? name, string? hours, int? capacity, bool needsBooking, string? rules, DateTimeOffset now) =>
        Create(name, hours, capacity, needsBooking ? BookingRules.WithTheTeam : BookingRules.NotBooked, rules, now);

    public static Result<CommonArea> Create(string? name, string? hours, int? capacity, BookingRules booking, string? rules, DateTimeOffset now)
    {
        var area = new CommonArea { Id = Guid.CreateVersion7(), CreatedAt = now };
        return area.Change(name, hours, capacity, booking, rules) is { } error ? error : area;
    }

    public Error? Change(string? name, string? hours, int? capacity, bool needsBooking, string? rules) =>
        Change(name, hours, capacity, needsBooking ? BookingRules.WithTheTeam : BookingRules.NotBooked, rules);

    public Error? Change(string? name, string? hours, int? capacity, BookingRules booking, string? rules)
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

        var checkedRules = booking.Checked();
        if (!checkedRules.IsSuccess) return checkedRules.Error;
        var b = checkedRules.Value!;

        (Name, Hours, Capacity, Rules) = (n, h, capacity, r);
        (Booking, BookingPeriod, BookingLink, BookingNotes) = (b.Mode, b.Period, b.Link ?? "", b.Notes ?? "");
        (BookingNeedsApproval, BookingMaxPerMonth) = (b.NeedsApproval, b.MaxPerMonth);
        ShiftList = string.Join('\n', b.Shifts.Select(s => $"{s.Name}|{s.StartText}|{s.EndText}"));
        return null;
    }

    /// <summary>
    ///     Sets the hours of the area day by day. The text written before stays kept, and is no longer what is told.
    /// </summary>
    public Error? ChangeHours(WeekHours hours)
    {
        if (IsRemoved) return BuildingErrors.AreaNotFound;
        HoursByDay = hours.Stored;
        return null;
    }

    /// <summary>
    ///     Returns how the area stands at a moment of the clock of the building.
    /// </summary>
    /// <param name="closure">The closure of the area that is going on or still to come, when there is one.</param>
    public AreaSituation SituationAt(DateTime now, AreaClosure? closure = null) =>
        AreaSituation.Of(Schedule, now, closure is not null && closure.Covers(DateOnly.FromDateTime(now)) ? closure.LastDay : null);

    public Error? Remove(DateTimeOffset now)
    {
        if (IsRemoved) return BuildingErrors.AreaNotFound;
        RemovedAt = now;
        return null;
    }
}
