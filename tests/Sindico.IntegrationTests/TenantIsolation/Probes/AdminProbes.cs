namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for the administrator of the service.
/// </summary>
public sealed class AdminProbes : ProbeSet
{
    public override int Order => 0;

    public override IReadOnlyDictionary<string, string> Excused { get; } = new Dictionary<string, string>
    {
        ["GET /admin/condos"] = "The administrator is above every condo by design; a manager is refused by RequireAdmin (AdminTests).",
        ["POST /admin/condos"] = "The administrator is above every condo by design; a manager is refused by RequireAdmin (AdminTests).",
        ["POST /admin/condos/{id:guid}/enter"] = "The administrator is above every condo by design; a manager is refused by RequireAdmin (AdminTests).",
        ["POST /admin/chat"] = "The administrator is above every condo by design; a manager is refused by RequireAdmin (AdminTests).",
    };
}
