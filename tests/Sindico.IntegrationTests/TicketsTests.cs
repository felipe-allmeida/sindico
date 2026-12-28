using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Identity.Domain;

namespace Sindico.IntegrationTests;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class TicketsTests(ApiFixture api)
{
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private async Task<(HttpClient Manager, HttpClient Resident, HttpClient Neighbor, Guid CondoId)> NewCondoAsync()
    {
        var (managerEmail, residentEmail, neighborEmail) = (Mail("sindico"), Mail("morador"), Mail("vizinho"));
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Chamados", managerEmail);
        await api.AddMemberAsync(condoId, residentEmail, Role.Resident);
        await api.AddMemberAsync(condoId, neighborEmail, Role.Resident);
        return (await api.LoginAsync(managerEmail), await api.LoginAsync(residentEmail), await api.LoginAsync(neighborEmail), condoId);
    }

    private static async Task<Guid> OpenAsync(HttpClient client, string subject = "Vazamento na garagem")
    {
        var response = await client.PostAsJsonAsync("/tickets", new { subject, category = "Maintenance", body = "Tem água pingando na vaga 12." });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    [Fact]
    public async Task Resident_opens_a_request_the_team_answers_and_the_first_response_is_stamped_once()
    {
        var (manager, resident, _, _) = await NewCondoAsync();
        var id = await OpenAsync(resident);

        var queue = await manager.GetFromJsonAsync<JsonElement>("/tickets?status=Open");
        var first = await manager.PostAsJsonAsync($"/tickets/{id}/messages", new { body = "Vamos olhar hoje à tarde." });
        var afterFirst = (await first.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("firstResponseAt").GetDateTimeOffset();
        await resident.PostAsJsonAsync($"/tickets/{id}/messages", new { body = "Obrigada!" });
        await manager.PostAsJsonAsync($"/tickets/{id}/messages", new { body = "Feito." });
        var details = await resident.GetFromJsonAsync<JsonElement>($"/tickets/{id}");

        Assert.Equal(id, Assert.Single(queue.EnumerateArray()).GetProperty("id").GetGuid());
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);
        var ticket = details.GetProperty("ticket");
        // The database keeps microseconds, so the stored instant can differ from the returned one by less than one.
        Assert.True((afterFirst - ticket.GetProperty("firstResponseAt").GetDateTimeOffset()).Duration() < TimeSpan.FromMilliseconds(1));
        Assert.Equal(("Answered", "OnTime"), (ticket.GetProperty("status").GetString(), ticket.GetProperty("responseState").GetString()));
        Assert.True(ticket.GetProperty("responseDueAt").GetDateTimeOffset() > ticket.GetProperty("openedAt").GetDateTimeOffset());
        var messages = details.GetProperty("messages").EnumerateArray().ToList();
        Assert.Equal(["Person", "Team", "Person", "Team"], messages.Select(m => m.GetProperty("origin").GetString()));
        Assert.Equal([true, false, true, false], messages.Select(m => m.GetProperty("mine").GetBoolean()));
        Assert.Equal("Tem água pingando na vaga 12.", messages[0].GetProperty("body").GetString());
    }

    [Fact]
    public async Task The_team_marks_a_request_as_urgent_which_goes_first_in_the_list_and_unmarks_it_without_any_email()
    {
        var (manager, resident, _, _) = await NewCondoAsync();
        var (otherManager, _, _, _) = await NewCondoAsync();
        var older = await OpenAsync(resident, "Lâmpada queimada");
        var id = await OpenAsync(resident, "Portão da garagem aberto");
        var mails = api.Emails.Sent.Count;

        var refused = await resident.PutAsJsonAsync($"/tickets/{id}/urgent", new { urgent = true });
        var elsewhere = await otherManager.PutAsJsonAsync($"/tickets/{id}/urgent", new { urgent = true });
        var marked = await manager.PutAsJsonAsync($"/tickets/{id}/urgent", new { urgent = true });
        var list = (await manager.GetFromJsonAsync<JsonElement>("/tickets")).EnumerateArray().ToList();
        var mine = (await resident.GetFromJsonAsync<JsonElement>($"/tickets/{id}")).GetProperty("ticket");
        var unmarked = await manager.PutAsJsonAsync($"/tickets/{id}/urgent", new { urgent = false });
        var after = (await manager.GetFromJsonAsync<JsonElement>("/tickets")).EnumerateArray().ToList();

        Assert.Equal(HttpStatusCode.Forbidden, refused.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, elsewhere.StatusCode);
        Assert.Equal(HttpStatusCode.OK, marked.StatusCode);
        Assert.True((await marked.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("urgent").GetBoolean());
        Assert.Equal([id, older], list.Select(t => t.GetProperty("id").GetGuid()));
        Assert.True(mine.GetProperty("urgent").GetBoolean());
        Assert.Equal(HttpStatusCode.OK, unmarked.StatusCode);
        Assert.Equal([older, id], after.Select(t => t.GetProperty("id").GetGuid()));
        Assert.All(after, t => Assert.False(t.GetProperty("urgent").GetBoolean()));
        // Marking by the team alerts nobody and stamps no alert: the team is who marked it.
        Assert.All(after, t => Assert.Equal(JsonValueKind.Null, t.GetProperty("alertedAt").ValueKind));
        Assert.Equal(mails, api.Emails.Sent.Count);
    }

    [Fact]
    public async Task A_person_sees_only_their_own_requests_and_another_condo_sees_none()
    {
        var (manager, resident, neighbor, _) = await NewCondoAsync();
        var (otherManager, _, _, _) = await NewCondoAsync();
        var id = await OpenAsync(resident);
        await OpenAsync(neighbor, "Lâmpada queimada");

        Assert.Equal(2, (await manager.GetFromJsonAsync<JsonElement>("/tickets")).GetArrayLength());
        Assert.Equal("Vazamento na garagem", Assert.Single((await resident.GetFromJsonAsync<JsonElement>("/tickets")).EnumerateArray()).GetProperty("subject").GetString());
        Assert.Empty((await otherManager.GetFromJsonAsync<JsonElement>("/tickets")).EnumerateArray());
        Assert.Equal(HttpStatusCode.NotFound, (await neighbor.GetAsync($"/tickets/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await neighbor.PostAsJsonAsync($"/tickets/{id}/messages", new { body = "oi" })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await neighbor.PutAsync($"/tickets/{id}/resolve", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await otherManager.GetAsync($"/tickets/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonymous().GetAsync("/tickets")).StatusCode);
    }

    [Fact]
    public async Task Resolving_closes_once_and_a_message_from_the_person_reopens()
    {
        var (manager, resident, _, _) = await NewCondoAsync();
        var id = await OpenAsync(resident);

        var resolved = await manager.PutAsync($"/tickets/{id}/resolve", null);
        var again = await resident.PutAsync($"/tickets/{id}/resolve", null);
        var reopened = await resident.PostAsJsonAsync($"/tickets/{id}/messages", new { body = "Voltou a pingar." });

        Assert.Equal("Resolved", (await resolved.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("status").GetString());
        Assert.Equal(HttpStatusCode.Conflict, again.StatusCode);
        var ticket = await reopened.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Open", ticket.GetProperty("status").GetString());
        Assert.Equal(JsonValueKind.Null, ticket.GetProperty("resolvedAt").ValueKind);
        Assert.Equal(JsonValueKind.Null, ticket.GetProperty("firstResponseAt").ValueKind);
    }

    [Fact]
    public async Task The_manager_opening_a_request_does_not_answer_it_by_writing_in_it()
    {
        var (manager, _, _, _) = await NewCondoAsync();
        var id = await OpenAsync(manager);

        var own = await manager.PostAsJsonAsync($"/tickets/{id}/messages", new { body = "Complemento." });

        Assert.Equal(JsonValueKind.Null, (await own.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("firstResponseAt").ValueKind);
    }

    [Fact]
    public async Task Invalid_input_is_refused_and_nothing_is_saved()
    {
        var (manager, resident, _, _) = await NewCondoAsync();

        var noSubject = await resident.PostAsJsonAsync("/tickets", new { subject = " ", category = "Other", body = "x" });
        var badCategory = await resident.PostAsJsonAsync("/tickets", new { subject = "x", category = "Party", body = "x" });
        var noBody = await resident.PostAsJsonAsync("/tickets", new { subject = "x", category = "Other", body = "" });
        var badStatus = await manager.GetAsync("/tickets?status=Sleeping");
        var badMonth = await resident.GetAsync("/tickets/summary?month=2026-13");

        Assert.All([noSubject, badCategory, noBody, badStatus, badMonth], r => Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode));
        Assert.Empty((await manager.GetFromJsonAsync<JsonElement>("/tickets")).EnumerateArray());

        var id = await OpenAsync(resident);
        Assert.Equal(HttpStatusCode.BadRequest, (await manager.PostAsJsonAsync($"/tickets/{id}/messages", new { body = " " })).StatusCode);
        Assert.Equal("Open", (await manager.GetFromJsonAsync<JsonElement>($"/tickets/{id}")).GetProperty("ticket").GetProperty("status").GetString());
    }

    [Fact]
    public async Task Every_person_of_the_condo_reads_the_summary_of_the_month_without_request_contents()
    {
        var (manager, resident, neighbor, _) = await NewCondoAsync();
        var answered = await OpenAsync(resident);
        await OpenAsync(resident, "Portão");
        await manager.PostAsJsonAsync($"/tickets/{answered}/messages", new { body = "Recebido." });

        var summary = await neighbor.GetFromJsonAsync<JsonElement>("/tickets/summary");
        var lastYear = await neighbor.GetFromJsonAsync<JsonElement>("/tickets/summary?month=2020-01");

        Assert.Equal((2, 1, 0, 4), (summary.GetProperty("opened").GetInt32(), summary.GetProperty("onTime").GetInt32(), summary.GetProperty("late").GetInt32(), summary.GetProperty("targetHours").GetInt32()));
        Assert.Equal(1, summary.GetProperty("running").GetInt32() + summary.GetProperty("overdue").GetInt32());
        Assert.DoesNotContain("Portão", summary.GetRawText());
        Assert.Equal(("2020-01", 0), (lastYear.GetProperty("month").GetString(), lastYear.GetProperty("opened").GetInt32()));
        Assert.Equal(JsonValueKind.Null, lastYear.GetProperty("onTimePercent").ValueKind);
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonymous().GetAsync("/tickets/summary")).StatusCode);
    }
}
