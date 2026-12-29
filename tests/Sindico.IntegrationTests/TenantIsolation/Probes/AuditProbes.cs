namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for audit.
/// </summary>
public sealed class AuditProbes : ProbeSet
{
    public override int Order => 10;

    public override IReadOnlyList<Probe> Probes { get; } =
    [
        Own("GET /audit/access-log", _ => Get("/audit/access-log")),
        Own("GET /audit/changes", _ => Get("/audit/changes?pageSize=100")),
    ];
}
