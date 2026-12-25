using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Sindico.Audit.Domain;
using Sindico.Common.Tenancy;
using Sindico.Identity.Domain;
using Sindico.IntegrationTests.TenantIsolation;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit.Abstractions;

namespace Sindico.IntegrationTests.PersonalData;

/// <summary>
///     Calls every route of the API inside one condo and checks that each answer that carries the e-mail or the phone
///     of another person left exactly one entry in the access log.
/// </summary>
/// <remarks>
///     The requests are the ones of the tenant isolation sweep, which a new route cannot stay out of, sent here with
///     the identifiers of the condo of the session. A route that starts to answer with a contact fails this test
///     until it records the read through <c>IAccessLog</c> or gets a reason in <see cref="Excused" />.
/// </remarks>
[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class PersonalDataSweepTests(ApiFixture api, ITestOutputHelper output)
{
    /// <summary>
    ///     The requests that answer with a contact of another person and record nothing, and why.
    /// </summary>
    public static readonly IReadOnlyDictionary<string, string> Excused = new Dictionary<string, string>
    {
        ["GET /members/employees as Resident"] =
            "The directory shows only the phone of an employee the condo chose to show to everyone who lives there (ShowContact).",
    };

    [Fact]
    public async Task Every_answer_with_the_contact_of_another_person_records_one_read()
    {
        var condo = await TenantIsolation.Condo.BuildAsync(api, "contatos", full: true);
        (await condo.Manager.PostAsJsonAsync("/members", new
        {
            name = "Vizinha", email = $"vizinha-{Guid.NewGuid():N}@exemplo.test", role = "Resident", phone = "51 98888-7777",
        })).EnsureSuccessStatusCode();
        List<string> failures = [];
        HashSet<string> recorded = [], excused = [];

        // Reads go first, so what the other requests change or remove is still there to be read.
        foreach (var probe in Probes.All.OrderBy(p => p.Route.StartsWith("GET ", StringComparison.Ordinal) ? 0 : 1))
        {
            var (client, reader) = probe.As == Session.Manager ? (condo.Manager, condo.Ids.Manager) : (condo.Resident, condo.Ids.Resident);
            var name = $"{probe.Route} as {probe.As}";
            var contacts = await ContactsOfOthersAsync(condo.Ids.Condo, reader);
            var before = (await ReadsAsync(condo.Ids.Condo)).Count;

            using var request = probe.Request(condo.Ids, condo.Ids);
            var sent = request.RequestUri + " " + (request.Content is null ? "" : await request.Content.ReadAsStringAsync());
            using var response = await client.SendAsync(request);
            var answer = Texts(await response.Content.ReadAsByteArrayAsync());
            var seen = contacts.Where(c => Has(answer, c) && !Has(sent, c)).ToList();
            var reads = (await ReadsAsync(condo.Ids.Condo)).Skip(before).ToList();
            output.WriteLine($"{name}: {(int)response.StatusCode}, {seen.Count} contacts, {reads.Count} reads");

            if (seen.Count == 0) continue;
            if (Excused.ContainsKey(name))
            {
                excused.Add(name);
                continue;
            }

            recorded.Add(name);
            if (reads.Count != 1 || reads[0].ActorUserId != reader || reads[0].Source != "api")
                failures.Add($"{name}: the answer carries the contact of another person ({string.Join(", ", seen)}) and recorded {reads.Count} reads by the reader");
        }

        Assert.True(failures.Count == 0, string.Join(Environment.NewLine, failures));
        // The sweep proves nothing if the contacts were never in an answer.
        Assert.Superset(new HashSet<string> { "GET /members as Manager", "GET /members/{userId:guid} as Manager", "GET /members/employees as Manager" }, recorded);
        Assert.Equal(Excused.Keys.Order(), excused.Order());
        Assert.All(Excused, e => Assert.False(string.IsNullOrWhiteSpace(e.Value), e.Key));
    }

    private static bool Has(string text, string contact) => text.Contains(contact, StringComparison.OrdinalIgnoreCase);

    /// <summary>
    ///     Returns the e-mails and phones of everyone in the condo but the reader, as the database holds them.
    /// </summary>
    private async Task<IReadOnlyList<string>> ContactsOfOthersAsync(Guid condoId, Guid reader)
    {
        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var people = await (
            from m in db.Set<Membership>()
            join u in db.Set<User>() on m.UserId equals u.Id
            where u.Id != reader
            select new { u.Email, m.Phone }).ToListAsync();
        var employees = await db.Set<Employee>().Select(e => new { e.Email, e.Phone }).ToListAsync();

        return [.. people.Concat(employees).SelectMany(p => new[] { p.Email, p.Phone }).Where(c => !string.IsNullOrWhiteSpace(c)).Select(c => c!).Distinct()];
    }

    private async Task<IReadOnlyList<AccessLogEntry>> ReadsAsync(Guid condoId)
    {
        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().Set<AccessLogEntry>().OrderBy(x => x.Id).ToListAsync();
    }

    /// <summary>
    ///     Returns the texts of an answer: every name and value when it is JSON, which may escape a character such as
    ///     the plus sign of a phone, and the bytes as text otherwise.
    /// </summary>
    private static string Texts(byte[] body)
    {
        var raw = Encoding.UTF8.GetString(body);
        try
        {
            using var json = JsonDocument.Parse(body);
            var texts = new StringBuilder(raw);
            Collect(json.RootElement, texts);
            return texts.ToString();
        }
        catch (JsonException)
        {
            return raw;
        }
    }

    private static void Collect(JsonElement element, StringBuilder texts)
    {
        switch (element.ValueKind)
        {
            case JsonValueKind.Object:
                foreach (var property in element.EnumerateObject()) Collect(property.Value, texts);
                break;
            case JsonValueKind.Array:
                foreach (var item in element.EnumerateArray()) Collect(item, texts);
                break;
            case JsonValueKind.String:
                texts.Append('\n').Append(element.GetString());
                break;
        }
    }
}
