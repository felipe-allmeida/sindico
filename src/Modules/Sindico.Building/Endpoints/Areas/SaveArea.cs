using Sindico.Building.Domain;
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

/// <param name="NeedsBooking">Used only when <paramref name="Booking" /> is not sent: booked with the team, or not booked.</param>
public sealed record SaveAreaRequest(string? Name, string? Hours, int? Capacity, bool NeedsBooking, string? Rules, BookingBody? Booking = null)
{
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

public sealed record AreaResponse(Guid Id, string Name, string Hours, int? Capacity, bool NeedsBooking, string Rules, IReadOnlyList<AreaPhotoResponse> Photos, BookingBody Booking)
{
    public static AreaResponse From(CommonArea a, IEnumerable<AreaPhoto> photos) =>
        new(a.Id, a.Name, a.Hours, a.Capacity, a.NeedsBooking, a.Rules, [.. photos.Select(p => new AreaPhotoResponse(p.Id, p.FileName))], BookingBody.From(a));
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
        var created = CommonArea.Create(request.Name, request.Hours, request.Capacity, booking.Value!, request.Rules, clock.GetUtcNow());
        if (!created.IsSuccess) return created.Error!.ToProblem(http);

        db.Add(created.Value!);
        await db.SaveChangesAsync(ct);
        return Results.Created($"/building/areas/{created.Value!.Id}", AreaResponse.From(created.Value, []));
    }

    /// <summary>
    ///     Changes what is registered about a common area.
    /// </summary>
    private static async Task<IResult> Change(Guid id, SaveAreaRequest request, AppDbContext db, HttpContext http, CancellationToken ct)
    {
        var area = await db.Set<CommonArea>().FirstOrDefaultAsync(a => a.Id == id && a.RemovedAt == null, ct);
        if (area is null) return BuildingErrors.AreaNotFound.ToProblem(http);
        var booking = request.ToRules();
        if (!booking.IsSuccess) return booking.Error!.ToProblem(http);
        if (area.Change(request.Name, request.Hours, request.Capacity, booking.Value!, request.Rules) is { } error) return error.ToProblem(http);

        await db.SaveChangesAsync(ct);
        var photos = await db.Set<AreaPhoto>().AsNoTracking().Where(p => p.AreaId == id).OrderBy(p => p.AddedAt).ThenBy(p => p.Id).ToListAsync(ct);
        return Results.Ok(AreaResponse.From(area, photos));
    }
}
