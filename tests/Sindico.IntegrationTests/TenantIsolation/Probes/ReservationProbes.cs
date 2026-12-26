using System.Net;

namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for reservations and draws (Building).
/// </summary>
public sealed class ReservationProbes : ProbeSet
{
    public override int Order => 80;

    public override IReadOnlyList<Probe> Probes { get; } =
    [
        Own("GET /building/reservations", _ => Get("/building/reservations")),
        Own("GET /building/draws", _ => Get("/building/draws")),
        Foreign("POST /building/reservations", (a, _) => Json(HttpMethod.Post, "/building/reservations", new { areaId = a.Area, date = a.Today.AddDays(21) })),
        Foreign("PUT /building/reservations/{id:guid}/confirm", (a, _) => Send(HttpMethod.Put, $"/building/reservations/{a.Reservation}/confirm")),
        Foreign("PUT /building/reservations/{id:guid}/refuse", (a, _) => Json(HttpMethod.Put, $"/building/reservations/{a.Reservation}/refuse", new { reason = "Obra." })),
        Foreign("PUT /building/reservations/{id:guid}/cancel", (a, _) => Json(HttpMethod.Put, $"/building/reservations/{a.Reservation}/cancel", new { reason = "Obra." })),
        Foreign("GET /building/areas/{id:guid}/taken", (a, _) => Get($"/building/areas/{a.Area}/taken"), Session.Manager, [HttpStatusCode.OK],
            "It lists the taken days of the area in the address among the bookings of the condo: for an area of another condo the list is empty, as for a made-up area."),
        Foreign("POST /building/draws", (a, _) => Json(HttpMethod.Post, "/building/draws", new { areaId = a.Area, date = a.Today.AddDays(50), title = "Festa" })),
        Foreign("PUT /building/draws/{id:guid}/run", (a, _) => Send(HttpMethod.Put, $"/building/draws/{a.Draw}/run")),
        Foreign("PUT /building/draws/{id:guid}/remove", (a, _) => Send(HttpMethod.Put, $"/building/draws/{a.Draw}/remove")),
    ];
}
