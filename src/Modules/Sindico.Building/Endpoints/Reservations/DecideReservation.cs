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

public sealed record ReservationReason(string? Reason);

public sealed class DecideReservation : IEndpoint
{
    public void Map(IEndpointRouteBuilder app)
    {
        app.MapPut("/building/reservations/{id:guid}/confirm", Confirm).RequirePermission(Permissions.BuildingWrite).WithTags("Building");
        app.MapPut("/building/reservations/{id:guid}/refuse", Refuse).RequirePermission(Permissions.BuildingWrite).WithTags("Building");
        app.MapPut("/building/reservations/{id:guid}/cancel", Cancel).RequirePermission(Permissions.BuildingRead).WithTags("Building");
    }

    /// <summary>
    ///     Confirms a booking that waits for the team, and tells who asked.
    /// </summary>
    private static Task<IResult> Confirm(Guid id, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, IBookingUpdates updates, HttpContext http, CancellationToken ct) =>
        DecideAsync(id, db, session, updates, http, BookingOutcome.Confirmed, r => r.Confirm(clock.GetUtcNow()), ct);

    /// <summary>
    ///     Refuses a booking that waits for the team, with an optional reason, and tells who asked.
    /// </summary>
    private static Task<IResult> Refuse(Guid id, ReservationReason? body, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, IBookingUpdates updates, HttpContext http, CancellationToken ct) =>
        DecideAsync(id, db, session, updates, http, BookingOutcome.Refused, r => r.Refuse(body?.Reason, clock.GetUtcNow()), ct);

    /// <summary>
    ///     Cancels a booking, by who asked for it or by the team, which may tell why.
    /// </summary>
    private static Task<IResult> Cancel(Guid id, ReservationReason? body, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, IBookingUpdates updates, HttpContext http, CancellationToken ct) =>
        DecideAsync(id, db, session, updates, http, BookingOutcome.Cancelled, r => r.Cancel(session.IsTeam() ? body?.Reason : null, clock.GetUtcNow()), ct);

    private static async Task<IResult> DecideAsync(
        Guid id, AppDbContext db, ClaimsPrincipal session, IBookingUpdates updates, HttpContext http, BookingOutcome outcome,
        Func<Reservation, Sindico.Common.Results.Error?> decide, CancellationToken ct)
    {
        var reservation = await db.Set<Reservation>().FirstOrDefaultAsync(r => r.Id == id, ct);
        if (reservation is null || (!session.IsTeam() && reservation.UserId != session.UserId())) return BuildingErrors.ReservationNotFound.ToProblem(http);
        if (decide(reservation) is { } error) return error.ToProblem(http);

        await db.SaveChangesAsync(ct);
        var areaName = await db.AreaNameAsync(reservation.AreaId, ct);
        if (reservation.UserId != session.UserId()) updates.Tell(reservation.Update(areaName, outcome));
        return Results.Ok(ReservationResponse.From(reservation, areaName, session.UserId()));
    }
}
