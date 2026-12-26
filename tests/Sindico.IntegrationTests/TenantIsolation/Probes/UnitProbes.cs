using System.Net;
using System.Text;
using Sindico.UnitTests.Support;

namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for units.
/// </summary>
public sealed class UnitProbes : ProbeSet
{
    public override int Order => 190;

    public override IReadOnlyList<Probe> Probes { get; } =
    [
        Own("GET /units", _ => Get("/units")),
        Own("POST /units", _ => Json(HttpMethod.Post, "/units", new { block = "B", numbers = new[] { "301" } })),
        Own("GET /dashboard", _ => Get("/dashboard")),
        Own("GET /my/units", _ => Get("/my/units"), Session.Resident),
        Own("POST /units/import/read", _ => Form("/units/import/read", "file", "moradores.csv", Encoding.UTF8.GetBytes(RosterSample.Csv()))),
        Own("POST /units/import", _ => Json(HttpMethod.Post, "/units/import",
            new { lines = new[] { new { block = "B", number = "302", name = "Nova", kind = "Owner", email = $"nova-{Guid.NewGuid():N}@exemplo.test" } } })),
        Foreign("POST /units/import/check", (a, _) => Json(HttpMethod.Post, "/units/import/check",
                new { lines = new[] { new { block = "B", number = "303", name = "Vizinha", kind = "Owner", email = a.ResidentEmail } } }),
            Session.Manager, [HttpStatusCode.OK],
            "It checks the lines against the people of the condo: a person of another condo is reported as new, as an e-mail nobody has."),
        Foreign("PUT /units/{unitId:guid}/residents/{userId:guid}", (a, _) => Json(HttpMethod.Put, $"/units/{a.Unit}/residents/{a.Resident}", new { kind = "Owner" })),
        Foreign("PUT /units/{unitId:guid}/residents/{userId:guid}", (a, b) => Json(HttpMethod.Put, $"/units/{b.Unit}/residents/{a.Resident}", new { kind = "Owner" })),
        Foreign("DELETE /units/{unitId:guid}/residents/{userId:guid}", (a, _) => Send(HttpMethod.Delete, $"/units/{a.Unit}/residents/{a.Resident}")),
        Foreign("PUT /units/{unitId:guid}", (a, _) => Json(HttpMethod.Put, $"/units/{a.Unit}", new { block = "Z", number = "999" })),
        Foreign("DELETE /units/{unitId:guid}", (a, _) => Send(HttpMethod.Delete, $"/units/{a.Unit}")),
    ];
}
