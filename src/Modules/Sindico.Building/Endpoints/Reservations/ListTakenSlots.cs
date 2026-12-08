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

/// <param name="Waiting">Whether people wait for it and nobody holds it yet.</param>
public sealed record TakenSlot(DateOnly Date, string Shift, bool Waiting);

public sealed class ListTakenSlots : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/building/areas/{id:guid}/taken", Handle).RequirePermission(Permissions.BuildingRead).WithTags("Building");

    /// <summary>
    ///     Returns the days and shifts of an area that are taken or asked for from today on, without telling by whom.
    /// </summary>
    private static async Task<IResult> Handle(Guid id, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = CondoCalendar.Today(clock);
        var taken = await db.Set<Reservation>().AsNoTracking()
            .Where(r => r.AreaId == id && r.Date >= today && (r.Status == ReservationStatus.Pending || r.Status == ReservationStatus.Confirmed))
            .Select(r => new { r.Date, r.Shift, r.ShiftHours, r.Status }).ToListAsync(ct);
        return Results.Ok(taken.GroupBy(r => (r.Date, r.Shift)).OrderBy(g => g.Key.Date).ThenBy(g => g.First().ShiftHours)
            .Select(g => new TakenSlot(g.Key.Date, g.Key.Shift, g.All(r => r.Status == ReservationStatus.Pending))));
    }
}
