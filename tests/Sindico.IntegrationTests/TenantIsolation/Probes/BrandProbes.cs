namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for brand on the report (Service).
/// </summary>
public sealed class BrandProbes : ProbeSet
{
    public override int Order => 170;

    public override IReadOnlyList<Probe> Probes { get; } =
    [
        Own("GET /service/brand", _ => Get("/service/brand")),
        Own("PUT /service/brand", _ => Json(HttpMethod.Put, "/service/brand", new { name = "Gestão Própria" })),
        Own("POST /service/brand/logo", _ => Form("/service/brand/logo", "file", "marca.png", Condo.Png)),
        Own("DELETE /service/brand/logo", _ => Send(HttpMethod.Delete, "/service/brand/logo")),
        Foreign("GET /service/brand/logo/{id:guid}", (a, _) => Get($"/service/brand/logo/{a.Logo}")),
    ];
}
