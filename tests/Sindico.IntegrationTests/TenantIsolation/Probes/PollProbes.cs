using System.Net;

namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for polls (Building).
/// </summary>
public sealed class PollProbes : ProbeSet
{
    public override int Order => 70;

    public override IReadOnlyList<Probe> Probes { get; } =
    [
        Own("GET /building/polls", _ => Get("/building/polls")),
        Own("POST /building/polls", b => Json(HttpMethod.Post, "/building/polls",
            new { question = "Trocar o portão?", options = new[] { "Sim", "Não" }, ownersOnly = false, lastDay = b.Today.AddDays(10) })),
        Foreign("GET /building/polls/{id:guid}/turnout", (a, _) => Get($"/building/polls/{a.Poll}/turnout")),
        Foreign("PUT /building/polls/{id:guid}/last-day", (a, _) => Json(HttpMethod.Put, $"/building/polls/{a.Poll}/last-day", new { lastDay = a.Today.AddDays(9) })),
        Foreign("PUT /building/polls/{id:guid}/close", (a, _) => Send(HttpMethod.Put, $"/building/polls/{a.Poll}/close")),
        Foreign("PUT /building/polls/{id:guid}/vote", (a, _) => Json(HttpMethod.Put, $"/building/polls/{a.Poll}/vote", new { optionId = a.PollOption })),
        Foreign("PUT /building/polls/{id:guid}/vote", (a, b) => Json(HttpMethod.Put, $"/building/polls/{b.Poll}/vote", new { optionId = a.PollOption }),
            Session.Resident, [HttpStatusCode.BadRequest],
            "The option is looked up among the options of the poll in the address, so an option of another condo is a choice not on the ballot (400), like any made-up option."),
    ];
}
