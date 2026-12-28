namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for areas (Building).
/// </summary>
public sealed class AreaProbes : ProbeSet
{
    public override int Order => 20;

    public override IReadOnlyList<Probe> Probes { get; } =
    [
        Own("GET /building/areas", _ => Get("/building/areas")),
        Own("POST /building/areas", _ => Json(HttpMethod.Post, "/building/areas", Area)),
        Foreign("PUT /building/areas/{id:guid}", (a, _) => Json(HttpMethod.Put, $"/building/areas/{a.Area}", Area)),
        Foreign("PUT /building/areas/{id:guid}/remove", (a, _) => Send(HttpMethod.Put, $"/building/areas/{a.Area}/remove")),
        Foreign("GET /building/areas/{id:guid}/closure/bookings", (a, _) => Get($"/building/areas/{a.Area}/closure/bookings?firstDay=2027-01-01&lastDay=2027-01-31")),
        Foreign("PUT /building/areas/{id:guid}/closure", (a, _) => Json(HttpMethod.Put, $"/building/areas/{a.Area}/closure",
            new { reason = "Obra", firstDay = "2027-06-01", lastDay = "2027-06-02", bookings = Array.Empty<Guid>() })),
        Foreign("PUT /building/areas/{id:guid}/reopen", (a, _) => Send(HttpMethod.Put, $"/building/areas/{a.Area}/reopen")),
        Foreign("POST /building/areas/{id:guid}/photos", (a, _) => Form($"/building/areas/{a.Area}/photos", "files", "foto.png", Condo.Png)),
        Foreign("GET /building/areas/{id:guid}/photos/{photoId:guid}/file", (a, _) => Get($"/building/areas/{a.Area}/photos/{a.AreaPhoto}/file")),
        Foreign("GET /building/areas/{id:guid}/photos/{photoId:guid}/file", (a, b) => Get($"/building/areas/{b.Area}/photos/{a.AreaPhoto}/file")),
        Foreign("DELETE /building/areas/{id:guid}/photos/{photoId:guid}", (a, _) => Send(HttpMethod.Delete, $"/building/areas/{a.Area}/photos/{a.AreaPhoto}")),
        Foreign("DELETE /building/areas/{id:guid}/photos/{photoId:guid}", (a, b) => Send(HttpMethod.Delete, $"/building/areas/{b.Area}/photos/{a.AreaPhoto}")),
    ];
}
