using System.Globalization;
using Sindico.Common.Results;

namespace Sindico.Building.Domain;

/// <summary>
///     Tells whether a common area has to be booked and where: with the management team, or in a tool outside
///     this system, such as the portal of the administration company.
/// </summary>
public enum BookingMode
{
    None,
    Team,
    Elsewhere,
}

/// <summary>
///     Tells what one booking takes: the whole day, or one of the shifts of the area.
/// </summary>
public enum BookingPeriod
{
    Day,
    Shift,
}

/// <summary>
///     Represents one part of the day an area can be booked for, such as "Night", from 19:00 to 23:00.
/// </summary>
public sealed record AreaShift(string Name, TimeOnly Start, TimeOnly End)
{
    public const int NameMaxLength = 30;
    private const string Format = "HH:mm";

    public string StartText => Start.ToString(Format, CultureInfo.InvariantCulture);
    public string EndText => End.ToString(Format, CultureInfo.InvariantCulture);

    public static Result<AreaShift> Create(string? name, string? start, string? end)
    {
        var n = (name ?? "").Trim();
        if (n.Length is 0 or > NameMaxLength || n.Contains('|') || n.Contains('\n')) return BuildingErrors.AreaShiftInvalid;
        if (!TimeOnly.TryParseExact(start, Format, CultureInfo.InvariantCulture, DateTimeStyles.None, out var from)) return BuildingErrors.AreaShiftInvalid;
        if (!TimeOnly.TryParseExact(end, Format, CultureInfo.InvariantCulture, DateTimeStyles.None, out var to)) return BuildingErrors.AreaShiftInvalid;
        if (to <= from) return BuildingErrors.AreaShiftInvalid;
        return new AreaShift(n, from, to);
    }
}

/// <summary>
///     Represents how an area is booked, as the team sets it.
/// </summary>
/// <param name="Link">The address of the tool where the booking is made, when it is made outside this system.</param>
/// <param name="Notes">What a resident has to know to book, as the team would tell it.</param>
/// <param name="MaxPerMonth">How many bookings one person can hold in the area in a calendar month, or none for no limit.</param>
/// <param name="NeedsApproval">Whether the team confirms each booking made with it, instead of it being confirmed at once.</param>
public sealed record BookingRules(BookingMode Mode, BookingPeriod Period, IReadOnlyList<AreaShift> Shifts, string? Link, string? Notes, bool NeedsApproval = true, int? MaxPerMonth = null)
{
    public const int MaxShifts = 4;
    public const int MaxMonthLimit = 31;
    public const int LinkMaxLength = 300;
    public const int NotesMaxLength = 500;

    public static readonly BookingRules NotBooked = new(BookingMode.None, BookingPeriod.Day, [], null, null);
    public static readonly BookingRules WithTheTeam = new(BookingMode.Team, BookingPeriod.Day, [], null, null);

    /// <summary>
    ///     Returns the rules as they are kept, or what is wrong with them.
    /// </summary>
    /// <remarks>
    ///     What does not apply to the mode is dropped: an area that is not booked keeps nothing, the link belongs
    ///     only to a booking made elsewhere, and the period and its shifts only to one made with the team.
    /// </remarks>
    public Result<BookingRules> Checked()
    {
        if (Mode == BookingMode.None) return NotBooked;
        var notes = (Notes ?? "").Trim();
        if (notes.Length > NotesMaxLength) return BuildingErrors.BookingNotesTooLong;

        if (Mode == BookingMode.Elsewhere)
        {
            var link = (Link ?? "").Trim();
            if (link.Length == 0 && notes.Length == 0) return BuildingErrors.BookingPlaceRequired;
            if (link.Length > 0 && (link.Length > LinkMaxLength || !Uri.TryCreate(link, UriKind.Absolute, out var uri) || (uri.Scheme != Uri.UriSchemeHttps && uri.Scheme != Uri.UriSchemeHttp)))
                return BuildingErrors.BookingLinkInvalid;
            return new BookingRules(Mode, BookingPeriod.Day, [], link, notes);
        }

        if (MaxPerMonth is < 1 or > MaxMonthLimit) return BuildingErrors.BookingLimitInvalid;
        if (Period == BookingPeriod.Day) return new BookingRules(Mode, Period, [], "", notes, NeedsApproval, MaxPerMonth);
        if (Shifts.Count == 0) return BuildingErrors.AreaShiftsRequired;
        if (Shifts.Count > MaxShifts) return BuildingErrors.TooManyShifts;
        if (Shifts.Select(s => s.Name.ToUpperInvariant()).Distinct().Count() != Shifts.Count) return BuildingErrors.AreaShiftInvalid;
        return new BookingRules(Mode, Period, [.. Shifts.OrderBy(s => s.Start)], "", notes, NeedsApproval, MaxPerMonth);
    }
}
