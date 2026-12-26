namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for documents (Building).
/// </summary>
public sealed class DocumentProbes : ProbeSet
{
    public override int Order => 30;

    public override IReadOnlyList<Probe> Probes { get; } =
    [
        Own("GET /building/documents", _ => Get("/building/documents")),
        Own("POST /building/documents", _ => Form("/building/documents", "file", "ata.pdf", Condo.Pdf("beta"), ("title", "Ata"), ("category", "Minutes"))),
        Foreign("GET /building/documents/{id:guid}/file", (a, _) => Get($"/building/documents/{a.Document}/file")),
        Foreign("PUT /building/documents/{id:guid}/answers", (a, _) => Json(HttpMethod.Put, $"/building/documents/{a.Document}/answers", new { use = true })),
        Foreign("PUT /building/documents/{id:guid}/remove", (a, _) => Send(HttpMethod.Put, $"/building/documents/{a.Document}/remove")),
    ];
}
