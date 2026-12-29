namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for entries and files (Finance).
/// </summary>
public sealed class EntryProbes : ProbeSet
{
    public override int Order => 100;

    public override IReadOnlyList<Probe> Probes { get; } =
    [
        Own("GET /finance/statement", _ => Get("/finance/statement")),
        Own("POST /finance/files", _ => Form("/finance/files", "file", "nota.pdf", Condo.Pdf("beta"))),
        Foreign("GET /finance/files/{id:guid}", (a, _) => Get($"/finance/files/{a.File}")),
        Foreign("POST /finance/entries", (a, _) => Json(HttpMethod.Post, "/finance/entries",
            new { date = a.Today, description = "Luz", category = "Utilities", amountCents = 100, receiptFileId = a.File })),
        Foreign("PUT /finance/entries/{id:guid}/receipt", (a, b) => Json(HttpMethod.Put, $"/finance/entries/{a.Entry}/receipt", new { fileId = b.File })),
        Foreign("PUT /finance/entries/{id:guid}/receipt", (a, b) => Json(HttpMethod.Put, $"/finance/entries/{b.Entry}/receipt", new { fileId = a.File })),
        Foreign("PUT /finance/entries/{id:guid}/void", (a, _) => Json(HttpMethod.Put, $"/finance/entries/{a.Entry}/void", new { reason = "Lançado em dobro." })),
    ];
}
