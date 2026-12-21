using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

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

        var changes = (await manager.GetFromJsonAsync<JsonElement>("/audit/changes")).EnumerateArray().ToList();
        var made = changes.Select(c => (Text(c, "entity"), Text(c, "action"), Text(c, "subject"))).ToList();
        Assert.Contains(("Notice", "Added", "Portão em conserto"), made);
        Assert.Contains(("Obligation", "Added", "Extintores"), made);
        Assert.Contains(("CommonArea", "Added", "Salão"), made);

        var edit = Assert.Single(changes, c => Text(c, "entity") == "CommonArea" && Text(c, "action") == "Modified");
        Assert.Equal(("Salão", "api"), (Text(edit, "subject"), Text(edit, "source")));
        Assert.False(string.IsNullOrEmpty(Text(edit, "actorName")));
        var hours = Assert.Single(edit.GetProperty("fields").EnumerateArray());
        Assert.Equal(("Hours", "8h às 22h", "8h às 20h"), (Text(hours, "field"), Text(hours, "before"), Text(hours, "after")));

        var areas = (await manager.GetFromJsonAsync<JsonElement>("/audit/changes?entity=CommonArea&page=2&pageSize=1")).EnumerateArray();
        Assert.Equal("Added", Text(Assert.Single(areas), "action"));
    }

    [Fact]
    public async Task Only_the_manager_reads_the_changes()
    {
        var (managerEmail, staffEmail, residentEmail) = (Mail("dona"), Mail("equipe"), Mail("morador"));
        await api.RegisterCondoAsync("Edifício Auditado", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        (await manager.PostAsJsonAsync("/members", new { name = "Equipe", email = staffEmail, role = "Staff" })).EnsureSuccessStatusCode();
        (await manager.PostAsJsonAsync("/members", new { name = "Morador", email = residentEmail, role = "Resident" })).EnsureSuccessStatusCode();

        Assert.Equal(HttpStatusCode.Forbidden, (await (await api.LoginAsync(staffEmail)).GetAsync("/audit/changes")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await (await api.LoginAsync(residentEmail)).GetAsync("/audit/changes")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonymous().GetAsync("/audit/changes")).StatusCode);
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

        var changes = (await manager.GetFromJsonAsync<JsonElement>("/audit/changes")).EnumerateArray().ToList();
        Assert.Contains(changes, c => Text(c, "entity") == "Survey");
        Assert.DoesNotContain(changes, c => Text(c, "entity") == "SurveyAnswer" || Text(c, "actorName") == "Marina");
    }
}
