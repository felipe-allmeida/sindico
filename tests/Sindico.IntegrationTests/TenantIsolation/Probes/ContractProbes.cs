namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for contract (Service).
/// </summary>
public sealed class ContractProbes : ProbeSet
{
    public override int Order => 140;

    public override IReadOnlyList<Probe> Probes { get; } =
    [
        Own("GET /service/contract", _ => Get("/service/contract")),
        Own("PUT /service/contract", _ => Json(HttpMethod.Put, "/service/contract", new { responseHours = 8 })),
        Foreign("PUT /service/contract", (a, _) => Json(HttpMethod.Put, "/service/contract", new { custom = new[] { new { id = a.Commitment, text = "Jardim" } } })),
        Foreign("PUT /service/commitments/{id:guid}/marks/{month}", (a, _) => Json(HttpMethod.Put,
            $"/service/commitments/{a.Commitment}/marks/{a.Today:yyyy-MM}", new { kept = false })),
    ];
}
