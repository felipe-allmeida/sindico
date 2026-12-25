using System.Security.Claims;
using Sindico.Building.Domain;
using Sindico.Building.Endpoints.Reservations;
using Sindico.Building.Infrastructure;
using Sindico.Common.Conversation;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Time;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Areas;

/// <param name="Reason">Why the area is closed, in up to 80 characters, or nothing.</param>
/// <param name="FirstDay">The first day the area is closed.</param>
/// <param name="LastDay">The last day the area is closed.</param>
/// <param name="Bookings">
///     The bookings the team saw on those days and agrees to cancel. When they are not the ones that stand now, nothing
///     is closed.
/// </param>
public sealed record CloseAreaRequest(string? Reason, DateOnly FirstDay, DateOnly LastDay, IReadOnlyList<Guid>? Bookings);

public sealed class CloseArea : IEndpoint
{
    public void Map(IEndpointRouteBuilder app)
    {
        app.MapGet("/building/areas/{id:guid}/closure/bookings", Affected).RequirePermission(Permissions.BuildingWrite).WithTags("Building");
        app.MapPut("/building/areas/{id:guid}/closure", Close).RequirePermission(Permissions.BuildingWrite).WithTags("Building");
        app.MapPut("/building/areas/{id:guid}/reopen", Reopen).RequirePermission(Permissions.BuildingWrite).WithTags("Building");
    }

    /// <summary>
    ///     Returns the bookings of an area that still stand between two days, which closing it on those days cancels.
    /// </summary>
    /// <remarks>
    ///     Days before today are left out: what already happened is not cancelled.
    /// </remarks>
    private static async Task<IResult> Affected(
        Guid id, DateOnly firstDay, DateOnly lastDay, AppDbContext db, TimeProvider clock, BookingCancellation cancellation, ClaimsPrincipal session, HttpContext http,
        CancellationToken ct)
    {
        var area = await db.Set<CommonArea>().AsNoTracking().FirstOrDefaultAsync(a => a.Id == id && a.RemovedAt == null, ct);
        if (area is null) return BuildingErrors.AreaNotFound.ToProblem(http);
        var open = await cancellation.OpenOfAreaAsync(id, From(firstDay, clock), lastDay, ct);
        return Results.Ok(open.Select(r => ReservationResponse.From(r, area.Name, session.UserId())));
    }

    /// <summary>
    ///     Closes an area from a day to another, or changes the closure it already has, cancelling the bookings on
    ///     those days and telling who booked.
    /// </summary>
    /// <remarks>
    ///     <para>
    ///         The team sends the bookings it saw. When another one appeared, or one of them is gone, nothing is
    ///         stored and the answer is a conflict, so the list is seen again before anything is cancelled.
    ///     </para>
    ///     <para>
    ///         The closure, the cancelled bookings and their notices are stored in one save.
    ///     </para>
    /// </remarks>
    private static async Task<IResult> Close(
        Guid id, CloseAreaRequest request, AppDbContext db, TimeProvider clock, BookingCancellation cancellation, ClaimsPrincipal session, HttpContext http,
        CancellationToken ct)
    {
        var area = await db.Set<CommonArea>().FirstOrDefaultAsync(a => a.Id == id && a.RemovedAt == null, ct);
        if (area is null) return BuildingErrors.AreaNotFound.ToProblem(http);
        var today = CondoCalendar.Today(clock);
        var closure = await db.CurrentAsync(id, today, ct, tracked: true);
        if (closure is null)
        {
            var created = AreaClosure.Create(id, request.FirstDay, request.LastDay, request.Reason, today, clock.GetUtcNow());
            if (!created.IsSuccess) return created.Error!.ToProblem(http);
            closure = created.Value!;
            db.Add(closure);
        }
        else if (closure.Change(request.FirstDay, request.LastDay, request.Reason, today) is { } error)
        {
            return error.ToProblem(http);
        }

        var open = await cancellation.OpenOfAreaAsync(id, From(closure.FirstDay, clock), closure.LastDay, ct);
        if (!open.Select(r => r.Id).ToHashSet().SetEquals(request.Bookings ?? [])) return BuildingErrors.ClosureBookingsChanged.ToProblem(http);
        cancellation.Cancel(open, area.Name, ReservationCause.AreaClosed, BookingOutcome.AreaClosed, closure.Reason, session.UserId());

        await db.SaveChangesAsync(ct);
        return Results.Ok(await AnswerAsync(area, closure, db, clock, ct));
    }

    /// <summary>
    ///     Ends the closure of an area so that it is open again today. A closure that had not started is dropped.
    /// </summary>
    /// <remarks>
    ///     The bookings the closure cancelled stay cancelled.
    /// </remarks>
    private static async Task<IResult> Reopen(Guid id, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var area = await db.Set<CommonArea>().AsNoTracking().FirstOrDefaultAsync(a => a.Id == id && a.RemovedAt == null, ct);
        if (area is null) return BuildingErrors.AreaNotFound.ToProblem(http);
        var today = CondoCalendar.Today(clock);
        var closure = await db.CurrentAsync(id, today, ct, tracked: true);
        if (closure is null) return BuildingErrors.ClosureNotFound.ToProblem(http);
        if (!closure.Reopen(today)) db.Remove(closure);

        await db.SaveChangesAsync(ct);
        return Results.Ok(await AnswerAsync(area, await db.CurrentAsync(id, today, ct), db, clock, ct));
    }

    /// <summary>
    ///     Returns the first day whose bookings a closure cancels: its first day, or today when it started before.
    /// </summary>
    private static DateOnly From(DateOnly firstDay, TimeProvider clock)
    {
        var today = CondoCalendar.Today(clock);
        return firstDay > today ? firstDay : today;
    }

    private static async Task<AreaResponse> AnswerAsync(CommonArea area, AreaClosure? closure, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var photos = await db.Set<AreaPhoto>().AsNoTracking().Where(p => p.AreaId == area.Id).OrderBy(p => p.AddedAt).ThenBy(p => p.Id).ToListAsync(ct);
        return AreaResponse.From(area, photos, clock, closure);
    }
}
