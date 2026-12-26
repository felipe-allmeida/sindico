namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for the health check.
/// </summary>
public sealed class HealthProbes : ProbeSet
{
    public override int Order => 0;

    public override IReadOnlyDictionary<string, string> Excused { get; } = new Dictionary<string, string>
    {
        ["GET /up"] = "Anonymous health check: it reads nothing of any condo.",
    };
}
