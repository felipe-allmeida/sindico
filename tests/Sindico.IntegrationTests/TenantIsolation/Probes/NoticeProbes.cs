namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for notices (Building).
/// </summary>
public sealed class NoticeProbes : ProbeSet
{
    public override int Order => 50;

    public override IReadOnlyList<Probe> Probes { get; } =
    [
        Own("GET /building/notices", _ => Get("/building/notices")),
        Own("POST /building/notices", _ => Fields("/building/notices", ("title", "Portão"), ("body", "Conserto na sexta."))),
        Foreign("PUT /building/notices/{id:guid}/withdraw", (a, _) => Send(HttpMethod.Put, $"/building/notices/{a.Notice}/withdraw")),
        Foreign("GET /building/notices/{id:guid}/attachments/{attachmentId:guid}/file", (a, _) => Get($"/building/notices/{a.Notice}/attachments/{a.NoticeAttachment}/file")),
        Foreign("GET /building/notices/{id:guid}/attachments/{attachmentId:guid}/file", (a, b) => Get($"/building/notices/{b.Notice}/attachments/{a.NoticeAttachment}/file")),
    ];
}
