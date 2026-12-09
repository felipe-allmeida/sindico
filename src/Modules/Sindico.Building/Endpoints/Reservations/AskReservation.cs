using System.Security.Claims;
using Sindico.Building.Infrastructure;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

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
    ///     <para>
    ///         The booking is confirmed at once, or waits when the area asks for approval or the day is given by a
    ///         draw. A confirmed day or shift is refused. Several people can wait for the same one, and the same
    ///         person asks for it only once.
    ///     </para>
    ///     <para>
    ///         An area with a limit refuses who already holds that many bookings in the calendar month of the day
    ///         asked for, counting the ones that wait. The team is not limited.
    ///     </para>
    /// </remarks>
    private static async Task<IResult> Handle(AskReservationRequest request, BookingDesk desk, ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        var booked = await desk.BookAsync(session.UserId(), session.IsTeam(), request.AreaId, request.Date, request.Shift, request.Note, ct);
        if (!booked.IsSuccess) return booked.Error!.ToProblem(http);
        var (reservation, area) = booked.Value;
        return Results.Created($"/building/reservations/{reservation.Id}", ReservationResponse.From(reservation, area, reservation.UserId));
    }
}
