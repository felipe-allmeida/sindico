using System.Security.Claims;
using Sindico.Building.Domain;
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

public sealed class RemoveArea : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/building/areas/{id:guid}/remove", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Removes a common area, which stops being listed and told to residents, and cancels its bookings from
    ///     today on, telling who booked.
    /// </summary>
    /// <remarks>
    ///     The removal, the cancelled bookings and their notices are stored in one save.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid id, AppDbContext db, TimeProvider clock, BookingCancellation cancellation, ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        var area = await db.Set<CommonArea>().FirstOrDefaultAsync(a => a.Id == id, ct);
        if (area is null) return BuildingErrors.AreaNotFound.ToProblem(http);
        if (area.Remove(clock.GetUtcNow()) is { } error) return error.ToProblem(http);
        var open = await cancellation.OpenOfAreaAsync(id, CondoCalendar.Today(clock), null, ct);
        cancellation.Cancel(open, area.Name, ReservationCause.AreaRemoved, BookingOutcome.AreaRemoved, null, session.UserId());

        await db.SaveChangesAsync(ct);
        return Results.NoContent();
    }
}
