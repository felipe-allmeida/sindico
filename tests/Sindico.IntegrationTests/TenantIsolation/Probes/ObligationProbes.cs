namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for obligations (Building).
/// </summary>
public sealed class ObligationProbes : ProbeSet
{
    public override int Order => 60;

    public override IReadOnlyList<Probe> Probes { get; } =
    [
        Own("GET /building/obligations", _ => Get("/building/obligations")),
        Own("POST /building/obligations", b => Json(HttpMethod.Post, "/building/obligations",
            new { title = "Caixa d'água", category = "Inspection", dueDate = b.Today.AddDays(60), recurrenceMonths = 6, notes = "" })),
        Foreign("PUT /building/obligations/{id:guid}", (a, b) => Json(HttpMethod.Put, $"/building/obligations/{a.Obligation}",
            new { title = "Outro nome", category = "Inspection", dueDate = b.Today.AddDays(60), recurrenceMonths = 6, notes = "" })),
        Foreign("PUT /building/obligations/{id:guid}/completions/{completionId:guid}/proof", (a, b) =>
            Json(HttpMethod.Put, $"/building/obligations/{a.Obligation}/completions/{a.Completion}/proof", new { documentId = b.Document })),
        Foreign("PUT /building/obligations/{id:guid}/completions/{completionId:guid}/proof", (a, b) =>
            Json(HttpMethod.Put, $"/building/obligations/{b.Obligation}/completions/{b.Completion}/proof", new { documentId = a.Document })),
        Foreign("PUT /building/obligations/{id:guid}/cancel", (a, _) => Json(HttpMethod.Put, $"/building/obligations/{a.Obligation}/cancel", new { reason = "Não se aplica." })),
        Own("GET /building/obligations/catalog", _ => Get("/building/obligations/catalog")),
        Own("POST /building/obligations/catalog", _ => Json(HttpMethod.Post, "/building/obligations/catalog", new { keys = new[] { "grease-trap" } })),
        Foreign("PUT /building/obligations/{id:guid}/due-date", (a, b) => Json(HttpMethod.Put, $"/building/obligations/{a.Obligation}/due-date",
            new { dueDate = b.Today.AddDays(30) })),
        Own("GET /building/profile", _ => Get("/building/profile")),
        Own("PUT /building/profile", _ => Json(HttpMethod.Put, "/building/profile",
            new { hasElevator = true, hasPipedGas = false, hasGenerator = false, hasPool = false, hasOwnStaff = false })),
        Own("POST /building/onboarding", _ => Json(HttpMethod.Post, "/building/onboarding",
            new { hasElevator = true, hasPipedGas = false, hasGenerator = false, hasPool = false, hasOwnStaff = false })),
        Foreign("PUT /building/obligations/{id:guid}/completion", (a, _) => Json(HttpMethod.Put, $"/building/obligations/{a.Obligation}/completion",
            new { doneOn = a.Today, note = "" })),
        Foreign("PUT /building/obligations/{id:guid}/completion", (a, b) => Json(HttpMethod.Put, $"/building/obligations/{b.Obligation}/completion",
            new { doneOn = b.Today, note = "", documentId = a.Document })),
    ];
}
