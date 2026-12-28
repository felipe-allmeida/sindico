using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Audit.Infrastructure;
using Sindico.Common.Tenancy;
using Sindico.Persistence;
using Sindico.Persistence.Jobs;
using Sindico.Persistence.Migrations;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.IntegrationTests;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class AuditTests(ApiFixture api)
{
    private static string Mail(string who) => $"{who}-{Guid.NewGuid():N}@exemplo.test";

    private static async Task<Guid> IdOf(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    private static string? Text(JsonElement change, string property) => change.GetProperty(property).GetString();

    private static async Task<List<JsonElement>> ChangesAsync(HttpClient client, string query = "") =>
        [.. (await client.GetFromJsonAsync<JsonElement>($"/audit/changes?pageSize=100&{query}")).GetProperty("items").EnumerateArray()];

    private static async Task<int> TotalAsync(HttpClient client, string path) =>
        (await client.GetFromJsonAsync<JsonElement>(path)).GetProperty("total").GetInt32();

    [Fact]
    public async Task What_the_manager_creates_and_edits_shows_in_the_audit()
    {
        var email = Mail("dona");
        await api.RegisterCondoAsync("Edifício Auditado", email);
        var manager = await api.LoginAsync(email);

        await Notices.PublishAsync(manager, "Portão em conserto", "Na sexta.");
        await IdOf(await manager.PostAsJsonAsync("/building/obligations",
            new { title = "Extintores", category = "Inspection", dueDate = api.Today.AddDays(30), recurrenceMonths = 12, notes = "" }));
        var areaId = await IdOf(await manager.PostAsJsonAsync("/building/areas", new { name = "Salão", hours = "8h às 22h", rules = "" }));
        var edited = await manager.PutAsJsonAsync($"/building/areas/{areaId}", new { name = "Salão", hours = "8h às 20h", rules = "" });
        Assert.Equal(HttpStatusCode.OK, edited.StatusCode);

        var changes = await ChangesAsync(manager);
        var made = changes.Select(c => (Text(c, "entity"), Text(c, "action"), Text(c, "subject"))).ToList();
        Assert.Contains(("Notice", "Added", "Portão em conserto"), made);
        Assert.Contains(("Obligation", "Added", "Extintores"), made);
        Assert.Contains(("CommonArea", "Added", "Salão"), made);

        var edit = Assert.Single(changes, c => Text(c, "entity") == "CommonArea" && Text(c, "action") == "Modified");
        Assert.Equal(("Salão", "api"), (Text(edit, "subject"), Text(edit, "source")));
        Assert.False(string.IsNullOrEmpty(Text(edit, "actorName")));
        var hours = Assert.Single(edit.GetProperty("fields").EnumerateArray());
        Assert.Equal(("Hours", "8h às 22h", "8h às 20h"), (Text(hours, "field"), Text(hours, "before"), Text(hours, "after")));

        var areas = await manager.GetFromJsonAsync<JsonElement>("/audit/changes?entity=CommonArea&page=2&pageSize=1");
        Assert.Equal(2, areas.GetProperty("total").GetInt32());
        Assert.Equal("Added", Text(Assert.Single(areas.GetProperty("items").EnumerateArray()), "action"));
        Assert.Equal(("Manager", areaId.ToString(), 1), (Text(edit, "actorRole"), Text(edit, "entityId"), edit.GetProperty("count").GetInt32()));
        Assert.False(edit.GetProperty("removed").GetBoolean());
    }

    [Theory]
    [InlineData("/audit/changes")]
    [InlineData("/audit/access-log")]
    public async Task Only_the_manager_reads_the_audit(string path)
    {
        var managerEmail = Mail("dona");
        await api.RegisterCondoAsync("Edifício Auditado", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        Assert.Equal(HttpStatusCode.OK, (await manager.GetAsync(path)).StatusCode);

        foreach (var role in new[] { "DeputyManager", "Staff", "Counselor", "Resident" })
        {
            var email = Mail(role.ToLowerInvariant());
            (await manager.PostAsJsonAsync("/members", new { name = role, email, role })).EnsureSuccessStatusCode();
            Assert.Equal(HttpStatusCode.Forbidden, (await (await api.LoginAsync(email)).GetAsync(path)).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await (await api.LoginAsync(email)).GetAsync($"{path}?q=a&role=Manager&from=2026-01-01")).StatusCode);
        }
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonymous().GetAsync(path)).StatusCode);
    }

    [Fact]
    public async Task The_filters_and_the_search_look_at_every_record_and_tell_the_total()
    {
        var (managerEmail, staffEmail) = (Mail("dona"), Mail("equipe"));
        await api.RegisterCondoAsync("Edifício Filtrado", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        (await manager.PostAsJsonAsync("/members", new { name = "Camila Rocha", email = staffEmail, role = "Staff" })).EnsureSuccessStatusCode();
        var staff = await api.LoginAsync(staffEmail);

        Assert.Equal(HttpStatusCode.Created, (await Notices.PublishAsync(manager, "Portão em conserto", "Na sexta.")).StatusCode);
        for (var i = 0; i < 25; i++)
            Assert.Equal(HttpStatusCode.Created, (await Notices.PublishAsync(staff, $"Aviso da equipe {i}", "Texto.")).StatusCode);
        var areaId = await IdOf(await manager.PostAsJsonAsync("/building/areas", new { name = "Salão", hours = "8h às 22h", rules = "" }));
        (await manager.PutAsJsonAsync($"/building/areas/{areaId}", new { name = "Salão", hours = "8h às 20h", rules = "" })).EnsureSuccessStatusCode();

        // The oldest notice is far from the first page of 20, and is found whatever the capitals and the accents.
        var first = await manager.GetFromJsonAsync<JsonElement>("/audit/changes?entity=Notice");
        Assert.Equal((26, 20), (first.GetProperty("total").GetInt32(), first.GetProperty("items").GetArrayLength()));
        Assert.DoesNotContain(first.GetProperty("items").EnumerateArray(), c => Text(c, "subject") == "Portão em conserto");
        var found = Assert.Single(await ChangesAsync(manager, "q=PORTAO em"));
        Assert.Equal(("Portão em conserto", "Manager"), (Text(found, "subject"), Text(found, "actorRole")));

        // By who did it, by the role held then, by the action and by a value.
        Assert.Equal(25, await TotalAsync(manager, "/audit/changes?entity=Notice&role=Staff"));
        Assert.Equal(26, await TotalAsync(manager, "/audit/changes?entity=Notice&role=Staff&role=Manager"));
        Assert.Equal(25, await TotalAsync(manager, "/audit/changes?entity=Notice&q=camila%20rocha"));
        Assert.Equal(0, await TotalAsync(manager, "/audit/changes?role=Resident"));
        var edit = Assert.Single(await ChangesAsync(manager, "action=Modified&entity=CommonArea"));
        Assert.Equal(edit.GetProperty("id").GetGuid(), Assert.Single(await ChangesAsync(manager, "q=" + Uri.EscapeDataString("8h às 20h"))).GetProperty("id").GetGuid());
        Assert.Equal(0, await TotalAsync(manager, "/audit/changes?action=Deleted&entity=CommonArea"));

        // Whole days of the condo: everything was done today.
        var today = api.Today;
        Assert.Equal(26, await TotalAsync(manager, $"/audit/changes?entity=Notice&from={today:yyyy-MM-dd}&to={today:yyyy-MM-dd}"));
        Assert.Equal(0, await TotalAsync(manager, $"/audit/changes?from={today.AddDays(1):yyyy-MM-dd}"));
        Assert.Equal(0, await TotalAsync(manager, $"/audit/changes?to={today.AddDays(-1):yyyy-MM-dd}"));
        Assert.Equal(HttpStatusCode.BadRequest, (await manager.GetAsync("/audit/changes?from=ontem")).StatusCode);
    }

    [Fact]
    public async Task A_cancellation_is_filtered_apart_from_an_edit_and_a_value_is_found_as_the_screen_writes_it()
    {
        var managerEmail = Mail("dona");
        await api.RegisterCondoAsync("Edifício Cancelado", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        var areaId = await IdOf(await manager.PostAsJsonAsync("/building/areas", new { name = "Salão", hours = "8h às 22h", rules = "" }));
        (await manager.PutAsJsonAsync($"/building/areas/{areaId}", new { name = "Salão", hours = "8h às 20h", rules = "" })).EnsureSuccessStatusCode();
        var entryId = await IdOf(await manager.PostAsJsonAsync("/finance/entries", new
        {
            date = api.Today.ToString("yyyy-MM-dd"), description = "Pintura do portão", category = "Maintenance", amountCents = 48050,
        }));
        (await manager.PutAsJsonAsync($"/finance/entries/{entryId}/void", new { reason = "Lançado duas vezes" })).EnsureSuccessStatusCode();

        var ended = Assert.Single(await ChangesAsync(manager, "action=Ended"));
        Assert.Equal(("LedgerEntry", "Modified", "Pintura do portão"), (Text(ended, "entity"), Text(ended, "action"), Text(ended, "subject")));
        Assert.Equal("CommonArea", Text(Assert.Single(await ChangesAsync(manager, "action=Changed")), "entity"));
        Assert.Equal(2, await TotalAsync(manager, "/audit/changes?action=Modified"));
        Assert.Equal(3, await TotalAsync(manager, "/audit/changes?action=Added&action=Ended&entity=LedgerEntry&entity=CommonArea"));

        // The amount is in the record of when the entry was made; voiding it did not change the amount.
        Assert.Equal("Added", Text(Assert.Single(await ChangesAsync(manager, "q=" + Uri.EscapeDataString("R$ 480,50"))), "action"));
        Assert.Equal(1, await TotalAsync(manager, "/audit/changes?q=" + Uri.EscapeDataString("480,50")));
        Assert.Equal(0, await TotalAsync(manager, "/audit/changes?q=" + Uri.EscapeDataString("R$ 48,05")));
        Assert.Equal(1, await TotalAsync(manager, "/audit/changes?entity=LedgerEntry&action=Added&q=" + Uri.EscapeDataString(api.Today.ToString("dd/MM/yyyy"))));
    }

    [Fact]
    public async Task What_was_opened_again_in_the_day_is_one_line_of_the_reads()
    {
        var managerEmail = Mail("dona");
        await api.RegisterCondoAsync("Edifício Relido", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        var response = await manager.PostAsJsonAsync("/members", new { name = "Ana Lima", email = Mail("ana"), role = "Resident" });
        response.EnsureSuccessStatusCode();
        var ana = (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("userId").GetGuid();

        for (var i = 0; i < 3; i++) (await manager.GetAsync("/members")).EnsureSuccessStatusCode();
        (await manager.GetAsync($"/members/{ana}")).EnsureSuccessStatusCode();

        var log = await manager.GetFromJsonAsync<JsonElement>("/audit/access-log");
        Assert.Equal(2, log.GetProperty("total").GetInt32());
        Assert.Equal(
            [("member", 1, "Ana Lima"), ("member_list", 3, null)],
            log.GetProperty("items").EnumerateArray().Select(r => (Text(r, "resource"), r.GetProperty("times").GetInt32(), Text(r, "resourceName"))).OrderBy(r => r.Item1));
        Assert.Equal(1, await TotalAsync(manager, "/audit/access-log?q=ana%20lima"));
        Assert.Equal(1, await TotalAsync(manager, "/audit/access-log?resource=member_list&role=Manager"));
    }

    [Fact]
    public async Task What_one_request_did_to_many_things_is_one_line_and_what_was_removed_is_marked()
    {
        var email = Mail("dona");
        await api.RegisterCondoAsync("Edifício Agrupado", email);
        var manager = await api.LoginAsync(email);

        (await manager.PostAsJsonAsync("/units", new { block = "A", numbers = new[] { "101", "102", "103", "104" } })).EnsureSuccessStatusCode();
        var units = Assert.Single(await ChangesAsync(manager, "entity=Unit"));
        Assert.Equal((4, "Added", JsonValueKind.Null, JsonValueKind.Null), (units.GetProperty("count").GetInt32(), Text(units, "action"), units.GetProperty("entityId").ValueKind, units.GetProperty("subject").ValueKind));
        Assert.Equal(1, await TotalAsync(manager, "/audit/changes?entity=Unit"));
        var one = Assert.Single(await ChangesAsync(manager, "entity=Unit&q=A%20103"));
        Assert.Equal((1, "A 103"), (one.GetProperty("count").GetInt32(), Text(one, "subject")));


        // One more unit, alone, which is then removed: both of its lines say it can no longer be opened.
        (await manager.PostAsJsonAsync("/units", new { block = "B", numbers = new[] { "900" } })).EnsureSuccessStatusCode();
        var added = Assert.Single(await ChangesAsync(manager, "entity=Unit&q=B%20900"));
        Assert.False(added.GetProperty("removed").GetBoolean());
        Assert.True((await manager.DeleteAsync($"/units/{Text(added, "entityId")}")).IsSuccessStatusCode);

        var lines = await ChangesAsync(manager, "entity=Unit&q=B%20900");
        Assert.Equal(["Deleted", "Added"], lines.Select(c => Text(c, "action")));
        Assert.All(lines, c => Assert.Equal((true, "B 900"), (c.GetProperty("removed").GetBoolean(), Text(c, "subject"))));
        Assert.False(one.GetProperty("removed").GetBoolean());
        Assert.Equal(3, await TotalAsync(manager, "/audit/changes?entity=Unit"));
    }

    [Fact]
    public async Task The_migration_queues_the_job_that_names_the_old_records()
    {
        var email = Mail("dona");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Antigo", email);
        var manager = await api.LoginAsync(email);
        Assert.Equal(HttpStatusCode.Created, (await Notices.PublishAsync(manager, "Aviso de antes", "Texto.")).StatusCode);
        await api.JobsDoneAsync(condoId);

        await using (var scope = api.Services.CreateAsyncScope())
        {
            scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            await db.Database.ExecuteSqlAsync($"UPDATE change_log SET action_id = NULL, subject = NULL, person_name = NULL, actor_role = NULL WHERE condo_id = {condoId}");
            await db.Database.ExecuteSqlAsync($"DELETE FROM queued_jobs WHERE kind = {OldAuditRecords.Kind}");
            // Raw SQL with no parameters: its braces are doubled, since EF reads them as placeholders.
            await db.Database.ExecuteSqlRawAsync(_20261225183713_AuditNamesAndRoles.NameOldRecords($"'{api.Clock.GetUtcNow():O}'").Replace("{", "{{").Replace("}", "}}"));
            Assert.Equal(1, await db.Set<QueuedJob>().CountAsync(j => j.Kind == OldAuditRecords.Kind));
        }
        await api.JobsDoneAsync(condoId);

        var notice = Assert.Single(await ChangesAsync(manager, "entity=Notice"));
        Assert.Equal(("Aviso de antes", "Manager", JsonValueKind.Null), (Text(notice, "subject"), Text(notice, "actorRole"), notice.GetProperty("actionId").ValueKind));
    }

    [Fact]
    public async Task Who_answered_a_survey_is_not_in_the_audit()
    {
        var (managerEmail, residentEmail) = (Mail("dona"), Mail("morador"));
        await api.RegisterCondoAsync("Edifício Auditado", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        (await manager.PostAsJsonAsync("/members", new { name = "Marina", email = residentEmail, role = "Resident" })).EnsureSuccessStatusCode();
        var survey = await IdOf(await manager.PostAsJsonAsync("/service/surveys", new { title = "Como estamos?" }));
        var resident = await api.LoginAsync(residentEmail);
        (await resident.PutAsJsonAsync($"/service/surveys/{survey}/answer", new { score = 1, comment = "Demora." })).EnsureSuccessStatusCode();

        var changes = await ChangesAsync(manager);
        Assert.Contains(changes, c => Text(c, "entity") == "Survey");
        Assert.Empty(await ChangesAsync(manager, "q=Demora"));
        Assert.Empty(await ChangesAsync(manager, "entity=SurveyAnswer"));
        Assert.DoesNotContain(changes, c => Text(c, "entity") == "SurveyAnswer" || Text(c, "actorName") == "Marina");
    }
}
