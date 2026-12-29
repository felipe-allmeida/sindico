namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for tickets.
/// </summary>
public sealed class TicketProbes : ProbeSet
{
    public override int Order => 180;

    public override IReadOnlyList<Probe> Probes { get; } =
    [
        Own("GET /tickets", _ => Get("/tickets")),
        Own("POST /tickets", _ => Json(HttpMethod.Post, "/tickets", new { subject = "Lâmpada", category = "Maintenance", body = "Queimou no hall." })),
        Own("GET /tickets/search", _ => Get("/tickets/search?q=Vazamento")),
        Own("GET /tickets/summary", _ => Get("/tickets/summary")),
        Own("GET /tickets/overview", _ => Get("/tickets/overview")),
        Foreign("GET /tickets/{id:guid}", (a, _) => Get($"/tickets/{a.Ticket}")),
        Foreign("POST /tickets/{id:guid}/messages", (a, _) => Json(HttpMethod.Post, $"/tickets/{a.Ticket}/messages", new { body = "Resolvido?" })),
        Foreign("PUT /tickets/{id:guid}/resolve", (a, _) => Send(HttpMethod.Put, $"/tickets/{a.Ticket}/resolve")),
        Foreign("PUT /tickets/{id:guid}/urgent", (a, _) => Json(HttpMethod.Put, $"/tickets/{a.Ticket}/urgent", new { urgent = true })),
        Foreign("GET /tickets/{id:guid}/attachments/{attachmentId:guid}/file", (a, _) => Get($"/tickets/{a.Ticket}/attachments/{a.TicketAttachment}/file")),
        Foreign("GET /tickets/{id:guid}/attachments/{attachmentId:guid}/file", (a, b) => Get($"/tickets/{b.Ticket}/attachments/{a.TicketAttachment}/file")),
    ];
}
