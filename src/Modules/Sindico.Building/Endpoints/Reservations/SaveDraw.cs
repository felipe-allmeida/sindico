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

public sealed record SaveDrawRequest(Guid AreaId, DateOnly Date, string? Title);

public sealed class SaveDraw : IEndpoint
{
    public void Map(IEndpointRouteBuilder app)
    {
        app.MapPost("/building/draws", Create).RequirePermission(Permissions.BuildingWrite).WithTags("Building");
        app.MapPut("/building/draws/{id:guid}/remove", Remove).RequirePermission(Permissions.BuildingWrite).WithTags("Building");
    }

    /// <summary>
    ///     Marks a day of an area as given by a draw.
    /// </summary>
    /// <remarks>
    ///     A day that already has a draw or a confirmed booking is refused. Bookings that already wait for the day
    ///     enter the draw.
    /// </remarks>
    private static async Task<IResult> Create(SaveDrawRequest request, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var area = await db.Set<CommonArea>().AsNoTracking().FirstOrDefaultAsync(a => a.Id == request.AreaId && a.RemovedAt == null, ct);
        if (area is null) return BuildingErrors.AreaNotFound.ToProblem(http);
        var created = DrawDate.Create(area, request.Date, request.Title, CondoCalendar.Today(clock), clock.GetUtcNow());
        if (!created.IsSuccess) return created.Error!.ToProblem(http);

        var draw = created.Value!;
        var taken = await db.Set<DrawDate>().AnyAsync(d => d.AreaId == area.Id && d.Date == draw.Date, ct)
            || await db.Set<Reservation>().AnyAsync(r => r.AreaId == area.Id && r.Date == draw.Date && r.Status == ReservationStatus.Confirmed, ct);
        if (taken) return ReservationErrors.DrawDateTaken.ToProblem(http);

        db.Add(draw);
        await db.SaveChangesAsync(ct);
        return Results.Created($"/building/draws/{draw.Id}", new DrawResponse(draw.Id, draw.AreaId, area.Name, draw.Date, draw.Title, true, null));
    }

    /// <summary>
    ///     Takes back a draw that was not run. The bookings that wait for the day stay waiting for the team.
    /// </summary>
    private static async Task<IResult> Remove(Guid id, AppDbContext db, HttpContext http, CancellationToken ct)
    {
        var draw = await db.Set<DrawDate>().FirstOrDefaultAsync(d => d.Id == id, ct);
        if (draw is null) return ReservationErrors.DrawNotFound.ToProblem(http);
        if (!draw.IsOpen) return ReservationErrors.DrawAlreadyRun.ToProblem(http);
        db.Remove(draw);
        await db.SaveChangesAsync(ct);
        return Results.NoContent();
    }
}
