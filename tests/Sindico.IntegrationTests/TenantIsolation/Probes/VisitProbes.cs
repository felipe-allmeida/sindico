namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for visits (Service).
/// </summary>
public sealed class VisitProbes : ProbeSet
{
    public override int Order => 160;

    public override IReadOnlyList<Probe> Probes { get; } =
    [
        Own("GET /service/visits", _ => Get("/service/visits")),
        Own("POST /service/visits", b => Json(HttpMethod.Post, "/service/visits", new { date = b.Today, notes = "Ronda." })),
        Foreign("PUT /service/visits/{id:guid}/void", (a, _) => Json(HttpMethod.Put, $"/service/visits/{a.Visit}/void", new { reason = "Prédio errado." })),
        Foreign("POST /service/visits/{id:guid}/photos", (a, _) => Form($"/service/visits/{a.Visit}/photos", "file", "ronda.png", Condo.Png)),
        Foreign("GET /service/visits/{id:guid}/photos/{photoId:guid}", (a, _) => Get($"/service/visits/{a.Visit}/photos/{a.VisitPhoto}")),
        Foreign("GET /service/visits/{id:guid}/photos/{photoId:guid}", (a, b) => Get($"/service/visits/{b.Visit}/photos/{a.VisitPhoto}")),
    ];
}
