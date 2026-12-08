using System.Security.Claims;
using Sindico.Building.Domain;
using Sindico.Common.Conversation;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Time;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Reservations;

/// <param name="Shift">The name of the shift, or an empty text for the whole day.</param>
/// <param name="Cause">Why the booking gave way to another one: "OtherConfirmed", "NotDrawn" or "None".</param>
/// <param name="Mine">Whether the booking is of who asks.</param>
public sealed record ReservationResponse(
    Guid Id, Guid AreaId, string AreaName, Guid UserId, DateOnly Date, string Shift, string ShiftHours, string Note, string Status, string Answer,
    DateTimeOffset CreatedAt, bool Mine, string Cause)
{
    public static ReservationResponse From(Reservation r, string areaName, Guid asker) =>
        new(r.Id, r.AreaId, areaName, r.UserId, r.Date, r.Shift, r.ShiftHours, r.Note, r.Status.ToString(), r.Answer, r.CreatedAt, r.UserId == asker, r.Cause.ToString());
}

internal static class ReservationAccess
{
    public static bool IsTeam(this ClaimsPrincipal session) => session.Can(Permissions.BuildingWrite);

    public static async Task<string> AreaNameAsync(this AppDbContext db, Guid areaId, CancellationToken ct) =>
        await db.Set<CommonArea>().AsNoTracking().Where(a => a.Id == areaId).Select(a => a.Name).FirstOrDefaultAsync(ct) ?? "";

    public static BookingUpdate Update(this Reservation r, string areaName, BookingOutcome outcome) =>
        new(r.CondoId, r.UserId, areaName, r.Date, r.Shift, outcome, r.Answer);
}

public sealed class ListReservations : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/building/reservations", Handle).RequirePermission(Permissions.BuildingRead).WithTags("Building");

    /// <summary>
    ///     Returns the bookings from today on, by date: all of them for the team, and only their own for anyone else.
    /// </summary>
    private static async Task<IResult> Handle(AppDbContext db, TimeProvider clock, ClaimsPrincipal session, CancellationToken ct)
    {
        var (today, me, team) = (CondoCalendar.Today(clock), session.UserId(), session.IsTeam());
        var items = await db.Set<Reservation>().AsNoTracking().Where(r => r.Date >= today && (team || r.UserId == me))
            .OrderBy(r => r.Date).ThenBy(r => r.ShiftHours).ThenBy(r => r.CreatedAt).ToListAsync(ct);
        var names = await db.Set<CommonArea>().AsNoTracking().ToDictionaryAsync(a => a.Id, a => a.Name, ct);
        return Results.Ok(items.Select(r => ReservationResponse.From(r, names.GetValueOrDefault(r.AreaId, ""), me)));
    }
}
