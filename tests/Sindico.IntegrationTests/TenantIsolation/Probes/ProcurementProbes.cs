using System.Net;

namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for hirings (Finance).
/// </summary>
public sealed class ProcurementProbes : ProbeSet
{
    public override int Order => 120;

    public override IReadOnlyList<Probe> Probes { get; } =
    [
        Own("GET /finance/procurements", _ => Get("/finance/procurements")),
        Own("POST /finance/procurements", _ => Json(HttpMethod.Post, "/finance/procurements", new { title = "Jardinagem", description = "" })),
        Foreign("GET /finance/procurements/{id:guid}", (a, _) => Get($"/finance/procurements/{a.Procurement}")),
        Foreign("POST /finance/procurements/{id:guid}/quotes", (a, _) => Json(HttpMethod.Post, $"/finance/procurements/{a.Procurement}/quotes",
            new { supplier = "Jardins", amountCents = 1_000, notes = "" })),
        Foreign("POST /finance/procurements/{id:guid}/quotes", (a, b) => Json(HttpMethod.Post, $"/finance/procurements/{b.Procurement}/quotes",
            new { supplier = "Jardins", amountCents = 1_000, notes = "", fileId = a.File })),
        Foreign("PUT /finance/procurements/{id:guid}/decision", (a, _) => Json(HttpMethod.Put, $"/finance/procurements/{a.Procurement}/decision",
            new { quoteId = a.Quote, justification = "Mais barato." })),
        Foreign("PUT /finance/procurements/{id:guid}/decision", (a, b) => Json(HttpMethod.Put, $"/finance/procurements/{b.Procurement}/decision",
            new { quoteId = a.Quote, justification = "Mais barato." }), Session.Manager, [HttpStatusCode.BadRequest],
            "The quote is looked up among the quotes of the hiring in the address, so a quote of another condo is a choice not offered (400), like any made-up quote."),
    ];
}
