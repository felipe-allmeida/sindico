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

public sealed record AskReservationRequest(Guid AreaId, DateOnly Date, string? Shift, string? Note);

public sealed class AskReservation : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/building/reservations", Handle).RequirePermission(Permissions.BuildingRead).WithTags("Building");

    /// <summary>
    ///     Books an area for who asks, for a day or one of its shifts.
    /// </summary>
    /// <remarks>
    ///     The booking is confirmed at once, or waits for the team when the area asks for approval. A day or shift
    ///     that someone already holds is refused.
    /// </remarks>
    private static async Task<IResult> Handle(AskReservationRequest request, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        var area = await db.Set<CommonArea>().AsNoTracking().FirstOrDefaultAsync(a => a.Id == request.AreaId && a.RemovedAt == null, ct);
        if (area is null) return BuildingErrors.AreaNotFound.ToProblem(http);
        var asked = Reservation.Ask(area, session.UserId(), request.Date, request.Shift, request.Note, CondoCalendar.Today(clock), clock.GetUtcNow());
        if (!asked.IsSuccess) return asked.Error!.ToProblem(http);

        var reservation = asked.Value!;
        var taken = await db.Set<Reservation>().AnyAsync(r => r.AreaId == area.Id && r.Date == reservation.Date && r.Shift == reservation.Shift
            && (r.Status == ReservationStatus.Pending || r.Status == ReservationStatus.Confirmed), ct);
        if (taken) return BuildingErrors.ReservationSlotTaken.ToProblem(http);

        db.Add(reservation);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            // Two people asked for the same day at the same moment, and the other one was saved first.
            return BuildingErrors.ReservationSlotTaken.ToProblem(http);
        }

        return Results.Created($"/building/reservations/{reservation.Id}", ReservationResponse.From(reservation, area.Name, reservation.UserId));
    }
}
