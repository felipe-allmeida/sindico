using System.Net;
using System.Reflection;
using System.Text.Json;
using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Xunit.Abstractions;

namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     Calls every route of the API with the session of one condo and the identifiers of another, and checks that
///     nothing of the other condo is read or changed.
/// </summary>
/// <remarks>
///     The routes come from the endpoint data source, so a new route fails the sweep until it gets a probe in
///     <see cref="Probes" /> or a reason in <see cref="Probes.Excused" />. A leak found here is fixed in the API, never by
///     loosening a probe.
/// </remarks>
[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class TenantIsolationTests(ApiFixture api, ITestOutputHelper output)
{
    /// <summary>
    ///     The word written in every text and file of the condo that must not leak.
    /// </summary>
    private const string Secret = "alfasecreto";

    [Fact]
    public void Every_route_is_swept_or_excused_with_a_reason()
    {
        var routes = api.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>()
            .SelectMany(e => (e.Metadata.GetMetadata<IHttpMethodMetadata>()?.HttpMethods ?? ["ANY"]).Select(m => $"{m} {e.RoutePattern.RawText}"))
            .ToHashSet(StringComparer.Ordinal);
        var swept = Probes.All.Select(p => p.Route).ToHashSet(StringComparer.Ordinal);

        Assert.True(routes.Count > 50, $"Only {routes.Count} routes were found: the endpoint data source is not the API's.");
        var unswept = routes.Where(r => !swept.Contains(r) && !Probes.Excused.ContainsKey(r)).Order(StringComparer.Ordinal).ToList();
        var gone = swept.Concat(Probes.Excused.Keys).Where(r => !routes.Contains(r)).Order(StringComparer.Ordinal).ToList();
        Assert.True(unswept.Count == 0, $"Routes with no probe in Probes.All and no reason in Probes.Excused: {string.Join(", ", unswept)}");
        Assert.True(gone.Count == 0, $"Probes or reasons for routes the API no longer has: {string.Join(", ", gone)}");
        Assert.DoesNotContain(swept, Probes.Excused.ContainsKey);
        Assert.All(Probes.Excused, e => Assert.False(string.IsNullOrWhiteSpace(e.Value), e.Key));
        Assert.All(Probes.All.Where(p => p.Allowed is not null), p => Assert.False(string.IsNullOrWhiteSpace(p.Why), p.Route));
    }

    [Fact]
    public async Task The_manager_of_one_condo_reads_and_changes_nothing_of_another_on_any_route()
    {
        var a = await Condo.BuildAsync(api, Secret, full: true);
        var b = await Condo.BuildAsync(api, "beta", full: false);
        // The notice is sent outside the site in the background; it must be done before the condo is photographed.
        await Notices.DeliveryAsync(a.Manager, a.Ids.Notice);
        await Notices.DeliveryAsync(b.Manager, b.Ids.Notice);
        var before = await CondoSnapshot.TakeAsync(api, a.Ids.Condo);
        string[] secrets = [Secret, .. before.Identifiers];
        var ghost = a.Ids.Ghost();
        List<string> failures = [];

        foreach (var (probe, index) in Probes.All.Select((p, i) => (p, i)))
        {
            var client = probe.As == Session.Manager ? b.Manager : b.Resident;
            var name = $"#{index} {probe.Route}";
            var answer = await SendAsync(client, probe.Request(a.Ids, b.Ids));
            output.WriteLine($"{name} ({probe.Reach}, {probe.As}): {(int)answer.Status} {answer.Code}");
            failures.AddRange(Leaks(name, answer, secrets));
            if (probe.Reach == Reach.Own)
            {
                if (!answer.IsSuccess) failures.Add($"{name}: answered {(int)answer.Status} {answer.Code} {answer.Body}");
                continue;
            }

            var allowed = probe.Allowed ?? [HttpStatusCode.Forbidden, HttpStatusCode.NotFound];
            if (!allowed.Contains(answer.Status)) failures.Add($"{name}: answered {(int)answer.Status} {answer.Code} {answer.Body}");
            var made = await SendAsync(client, probe.Request(ghost, b.Ids));
            if (made.Status != answer.Status || made.Code != answer.Code
                || (answer.IsSuccess && Normalize(made.Body, ghost) != Normalize(answer.Body, a.Ids)))
                failures.Add($"{name}: answers {(int)answer.Status} {answer.Code} to the other condo but {(int)made.Status} {made.Code} to identifiers that exist nowhere");
        }

        var after = await CondoSnapshot.TakeAsync(api, a.Ids.Condo);
        Assert.True(failures.Count == 0, string.Join(Environment.NewLine, failures));
        Assert.True(before.ChangesTo(after).Count == 0, string.Join(Environment.NewLine, before.ChangesTo(after)));
    }

    private sealed record Answer(HttpStatusCode Status, string? Code, string Body, string Sent)
    {
        public bool IsSuccess => (int)Status is >= 200 and < 300;
    }

    private async Task<Answer> SendAsync(HttpClient client, HttpRequestMessage request)
    {
        var sent = request.RequestUri + " " + (request.Content is null ? "" : await request.Content.ReadAsStringAsync());
        using var response = await client.SendAsync(request);
        var body = await response.Content.ReadAsStringAsync();
        string? code = null;
        if (response.Content.Headers.ContentType?.MediaType?.EndsWith("json", StringComparison.Ordinal) == true && body.Length > 0)
        {
            using var json = JsonDocument.Parse(body);
            if (json.RootElement.ValueKind == JsonValueKind.Object && json.RootElement.TryGetProperty("error_code", out var value)) code = value.GetString();
        }

        if ((int)response.StatusCode >= 500) body += Environment.NewLine + string.Join(Environment.NewLine, api.Logs.Errors);
        return new Answer(response.StatusCode, code, body, sent);
    }

    /// <summary>
    ///     Lists what of the other condo came back in an answer and was not in the request that caused it.
    /// </summary>
    private static IEnumerable<string> Leaks(string name, Answer answer, IEnumerable<string> secrets)
    {
        if ((int)answer.Status >= 500) yield return $"{name}: failed with {(int)answer.Status}: {answer.Body}";
        var leaked = secrets.Where(s => answer.Body.Contains(s, StringComparison.OrdinalIgnoreCase) && !answer.Sent.Contains(s, StringComparison.OrdinalIgnoreCase)).ToList();
        if (leaked.Count > 0) yield return $"{name}: the answer carries {string.Join(", ", leaked)} of the other condo: {answer.Body}";
    }

    /// <summary>
    ///     Writes the name of each identifier in place of its value, so two answers about different identifiers compare.
    /// </summary>
    private static string Normalize(string body, CondoIds ids)
    {
        foreach (var property in typeof(CondoIds).GetProperties(BindingFlags.Public | BindingFlags.Instance))
        {
            var value = property.GetValue(ids) switch
            {
                Guid id => id.ToString("D"),
                string text when property.Name != nameof(CondoIds.FindingMonth) => text,
                _ => null,
            };
            if (!string.IsNullOrEmpty(value)) body = body.Replace(value, "{" + property.Name + "}", StringComparison.OrdinalIgnoreCase);
        }

        return body;
    }
}
