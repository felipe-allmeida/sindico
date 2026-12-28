using Sindico.Building.Domain;
using Sindico.Building.Infrastructure;
using Sindico.Common.Endpoints;
using Sindico.Common.Results;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Areas;

public sealed record ShiftBody(string? Name, string? Start, string? End);

/// <param name="Mode">None, Team or Elsewhere.</param>
/// <param name="Period">Day or Shift.</param>
/// <param name="NeedsApproval">Whether the team confirms each booking; taken as yes when not sent.</param>
public sealed record BookingBody(string? Mode, string? Period, IReadOnlyList<ShiftBody>? Shifts, string? Link, string? Notes, bool? NeedsApproval = null, int? MaxPerMonth = null)
{
    public static BookingBody From(CommonArea a) =>
        new(a.Booking.ToString(), a.BookingPeriod.ToString(), [.. a.Shifts.Select(s => new ShiftBody(s.Name, s.StartText, s.EndText))], a.BookingLink, a.BookingNotes, a.BookingNeedsApproval, a.BookingMaxPerMonth);
}

/// <param name="Day">The day of the week by its English name, such as Monday.</param>
/// <param name="Opens">The time the area opens, as HH:mm.</param>
/// <param name="Closes">The time it closes, as HH:mm; one that is not after the opening is on the next day.</param>
public sealed record DayHoursBody(string? Day, string? Opens, string? Closes);

/// <param name="State">MissingHours, Open, OpensLater, ClosedToday or ClosedUntil.</param>
/// <param name="At">The time the area closes when open, or opens when it opens later, as HH:mm.</param>
/// <param name="Until">The last day the area is closed, when it is closed for a while.</param>
public sealed record AreaStatusBody(string State, string? At, DateOnly? Until)
{
    public static AreaStatusBody From(AreaSituation s) => new(s.State.ToString(), s.At?.ToString("HH:mm", System.Globalization.CultureInfo.InvariantCulture), s.Until);
}

/// <summary>
///     Represents the days an area is closed for a while.
/// </summary>
/// <param name="Reason">Why, as the team wrote it, or an empty text.</param>
public sealed record AreaClosureBody(DateOnly FirstDay, DateOnly LastDay, string Reason)
{
    public static AreaClosureBody? From(AreaClosure? closure) => closure is null ? null : new(closure.FirstDay, closure.LastDay, closure.Reason);
}

/// <param name="NeedsBooking">Used only when <paramref name="Booking" /> is not sent: booked with the team, or not booked.</param>
/// <param name="Schedule">The hours day by day. Not sent, the ones registered stay; sent empty, the area goes back to having none.</param>
public sealed record SaveAreaRequest(string? Name, string? Hours, int? Capacity, bool NeedsBooking, string? Rules, BookingBody? Booking = null, IReadOnlyList<DayHoursBody>? Schedule = null)
{
    /// <summary>
    ///     Returns the hours day by day that were sent, <see langword="null" /> when none were, or what is wrong with them.
    /// </summary>
    public Result<WeekHours?> ToSchedule()
    {
        if (Schedule is null) return (WeekHours?)null;
        var days = new List<DayHours>();
        foreach (var body in Schedule)
        {
            var day = DayHours.Create(body.Day, body.Opens, body.Closes);
            if (!day.IsSuccess) return day.Error!;
            days.Add(day.Value!);
        }

        var week = WeekHours.Create(days);
        return week.IsSuccess ? week.Value : week.Error!;
    }

    public Result<BookingRules> ToRules()
    {
        if (Booking is null) return NeedsBooking ? BookingRules.WithTheTeam : BookingRules.NotBooked;
        if (!Enum.TryParse<BookingMode>(Booking.Mode, out var mode) || !Enum.IsDefined(mode)) return BuildingErrors.BookingModeUnknown;
        var period = BookingPeriod.Day;
        if (Booking.Period is not null && (!Enum.TryParse(Booking.Period, out period) || !Enum.IsDefined(period))) return BuildingErrors.BookingModeUnknown;
        var shifts = new List<AreaShift>();
        // The shifts are read only where they count, so what is left in the form of another mode refuses nothing.
        if (mode == BookingMode.Team && period == BookingPeriod.Shift)
        {
            foreach (var body in Booking.Shifts ?? [])
            {
                var shift = AreaShift.Create(body.Name, body.Start, body.End);
                if (!shift.IsSuccess) return shift.Error!;
                shifts.Add(shift.Value!);
            }
        }

        return new BookingRules(mode, period, shifts, Booking.Link, Booking.Notes, Booking.NeedsApproval ?? true, Booking.MaxPerMonth);
    }
}

public sealed record AreaPhotoResponse(Guid Id, string FileName);

/// <param name="Hours">The hours as the team wrote them before telling them day by day, which are what is told while <paramref name="Schedule" /> is empty.</param>
/// <param name="Schedule">The hours day by day, from Monday to Sunday. A day that is not here is a day the area is closed.</param>
/// <param name="Status">How the area stands now, by the clock of the building.</param>
/// <param name="Closure">The closure of the area that is going on or the next one to start, when there is one.</param>
public sealed record AreaResponse(
    Guid Id, string Name, string Hours, int? Capacity, bool NeedsBooking, string Rules, IReadOnlyList<AreaPhotoResponse> Photos, BookingBody Booking,
    IReadOnlyList<DayHoursBody> Schedule, AreaStatusBody Status, AreaClosureBody? Closure)
{
    public static AreaResponse From(CommonArea a, IEnumerable<AreaPhoto> photos, TimeProvider clock, AreaClosure? closure = null) =>
        new(a.Id, a.Name, a.Hours, a.Capacity, a.NeedsBooking, a.Rules, [.. photos.Select(p => new AreaPhotoResponse(p.Id, p.FileName))], BookingBody.From(a),
            [.. a.Schedule.Days.Select(d => new DayHoursBody(d.Day.ToString(), d.OpensText, d.ClosesText))],
            AreaStatusBody.From(a.SituationAt(Sindico.Common.Time.CondoCalendar.ClockAt(clock.GetUtcNow()), closure)), AreaClosureBody.From(closure));
}

public sealed class SaveArea : IEndpoint
{
    public const int MaxAreas = 60;

    public void Map(IEndpointRouteBuilder app)
    {
        app.MapPost("/building/areas", Create).RequirePermission(Permissions.BuildingWrite).WithTags("Building");
        app.MapPut("/building/areas/{id:guid}", Change).RequirePermission(Permissions.BuildingWrite).WithTags("Building");
    }

    /// <summary>
    ///     Registers a common area of the building, with its hours, capacity and rules of use.
    /// </summary>
    private static async Task<IResult> Create(SaveAreaRequest request, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        if (await db.Set<CommonArea>().CountAsync(a => a.RemovedAt == null, ct) >= MaxAreas) return BuildingErrors.TooManyAreas.ToProblem(http);
        var booking = request.ToRules();
        if (!booking.IsSuccess) return booking.Error!.ToProblem(http);
        var schedule = request.ToSchedule();
        if (!schedule.IsSuccess) return schedule.Error!.ToProblem(http);
        var created = CommonArea.Create(request.Name, request.Hours, request.Capacity, booking.Value!, request.Rules, clock.GetUtcNow());
        if (!created.IsSuccess) return created.Error!.ToProblem(http);
        if (schedule.Value is { } hours) created.Value!.ChangeHours(hours);

        db.Add(created.Value!);
        await db.SaveChangesAsync(ct);
        return Results.Created($"/building/areas/{created.Value!.Id}", AreaResponse.From(created.Value, [], clock));
    }

    /// <summary>
    ///     Changes what is registered about a common area.
    /// </summary>
    private static async Task<IResult> Change(Guid id, SaveAreaRequest request, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var area = await db.Set<CommonArea>().FirstOrDefaultAsync(a => a.Id == id && a.RemovedAt == null, ct);
        if (area is null) return BuildingErrors.AreaNotFound.ToProblem(http);
        var booking = request.ToRules();
        if (!booking.IsSuccess) return booking.Error!.ToProblem(http);
        var schedule = request.ToSchedule();
        if (!schedule.IsSuccess) return schedule.Error!.ToProblem(http);
        if (area.Change(request.Name, request.Hours, request.Capacity, booking.Value!, request.Rules) is { } error) return error.ToProblem(http);
        if (schedule.Value is { } hours) area.ChangeHours(hours);

        await db.SaveChangesAsync(ct);
        var photos = await db.Set<AreaPhoto>().AsNoTracking().Where(p => p.AreaId == id).OrderBy(p => p.AddedAt).ThenBy(p => p.Id).ToListAsync(ct);
        return Results.Ok(AreaResponse.From(area, photos, clock, await db.CurrentAsync(id, Sindico.Common.Time.CondoCalendar.Today(clock), ct)));
    }
}
