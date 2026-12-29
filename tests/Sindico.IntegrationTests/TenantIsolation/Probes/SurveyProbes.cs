namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for surveys (Service).
/// </summary>
public sealed class SurveyProbes : ProbeSet
{
    public override int Order => 150;

    public override IReadOnlyList<Probe> Probes { get; } =
    [
        Own("GET /service/surveys", _ => Get("/service/surveys")),
        Own("POST /service/surveys", _ => Json(HttpMethod.Post, "/service/surveys", new { title = "Pesquisa" })),
        Foreign("PUT /service/surveys/{id:guid}/answer", (a, _) => Json(HttpMethod.Put, $"/service/surveys/{a.Survey}/answer", new { score = 5, comment = "" }), Session.Resident),
        Foreign("PUT /service/surveys/{id:guid}/close", (a, _) => Send(HttpMethod.Put, $"/service/surveys/{a.Survey}/close")),
        Foreign("GET /service/surveys/{id:guid}/comments", (a, _) => Get($"/service/surveys/{a.Survey}/comments")),
    ];
}
