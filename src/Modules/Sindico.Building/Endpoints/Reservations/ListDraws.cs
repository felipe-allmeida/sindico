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

/// <param name="Entries">How many bookings wait for the day, or <see langword="null" /> for who is not on the team.</param>
public sealed record DrawResponse(Guid Id, Guid AreaId, string AreaName, DateOnly Date, string Title, bool Open, int? Entries);

public sealed class ListDraws : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/building/draws", Handle).RequirePermission(Permissions.BuildingRead).WithTags("Building");

    /// <summary>
    ///     Returns the days given by a draw from today on, by date. Only the team sees how many people wait for each.
    /// </summary>
    private static async Task<IResult> Handle(AppDbContext db, TimeProvider clock, ClaimsPrincipal session, CancellationToken ct)
    {
        var today = CondoCalendar.Today(clock);
        var draws = await db.Set<DrawDate>().AsNoTracking().Where(d => d.Date >= today).OrderBy(d => d.Date).ToListAsync(ct);
        var names = await db.Set<CommonArea>().AsNoTracking().ToDictionaryAsync(a => a.Id, a => a.Name, ct);
        var waiting = session.IsTeam()
            ? await db.Set<Reservation>().AsNoTracking().Where(r => r.Date >= today && r.Status == ReservationStatus.Pending)
                .Select(r => new { r.AreaId, r.Date }).ToListAsync(ct)
            : null;
        return Results.Ok(draws.Select(d => new DrawResponse(d.Id, d.AreaId, names.GetValueOrDefault(d.AreaId, ""), d.Date, d.Title, d.IsOpen,
            waiting?.Count(r => r.AreaId == d.AreaId && r.Date == d.Date))));
    }
}
