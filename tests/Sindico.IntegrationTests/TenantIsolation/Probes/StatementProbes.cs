namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for statements, summary and findings (Finance).
/// </summary>
public sealed class StatementProbes : ProbeSet
{
    public override int Order => 110;

    public override IReadOnlyList<Probe> Probes { get; } =
    [
        Own("GET /finance/imports", _ => Get("/finance/imports")),
        Own("POST /finance/imports/preview", b => Form("/finance/imports/preview", "file", "extrato.xlsx", Condo.Statement(b.Today, "beta", 5_000m))),
        Own("POST /finance/imports", b => Form("/finance/imports", "file", "extrato.xlsx", Condo.Statement(b.Today, "beta", 5_000m))),
        Own("GET /finance/summary", _ => Get("/finance/summary")),
        Own("GET /finance/panel", _ => Get("/finance/panel")),
        Foreign("PUT /finance/findings/{key}", (a, _) => Json(HttpMethod.Put, $"/finance/findings/{a.FindingKey}",
            new { month = a.FindingMonth, verdict = "Cleared", note = "" })),
    ];
}
