namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for information (Building).
/// </summary>
public sealed class InfoProbes : ProbeSet
{
    public override int Order => 40;

    public override IReadOnlyList<Probe> Probes { get; } =
    [
        Own("GET /building/info", _ => Get("/building/info")),
        Own("POST /building/info", _ => Json(HttpMethod.Post, "/building/info", new { title = "Zelador", text = "Ramal 9" })),
        Own("PUT /building/info/topics/{topic}", _ => Json(HttpMethod.Put, "/building/info/topics/gas", new { title = "Gás", text = "Botijão no térreo." })),
        Foreign("PUT /building/info/{id:guid}", (a, _) => Json(HttpMethod.Put, $"/building/info/{a.Info}", new { title = "Zelador", text = "Ramal 9" })),
        Foreign("PUT /building/info/{id:guid}/remove", (a, _) => Send(HttpMethod.Put, $"/building/info/{a.Info}/remove")),
    ];
}
