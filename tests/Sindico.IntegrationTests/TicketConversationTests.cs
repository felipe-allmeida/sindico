using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Identity.Domain;

namespace Sindico.IntegrationTests;

/// <summary>
///     Covers what the conversation of a request tells each reader: who wrote each message and what happened to it.
/// </summary>
[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class TicketConversationTests(ApiFixture api)
{
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private async Task<(HttpClient Manager, HttpClient Staff, HttpClient Resident, Guid StaffId)> NewCondoAsync()
    {
        var (managerEmail, staffEmail, residentEmail) = (Mail("sindico"), Mail("equipe"), Mail("morador"));
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Conversa", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        (await manager.PostAsJsonAsync("/members", new { name = "Paula Teixeira", email = staffEmail, role = "Staff" })).EnsureSuccessStatusCode();
        (await manager.PostAsJsonAsync("/members", new { name = "Bruno Reis", email = residentEmail, role = "Resident" })).EnsureSuccessStatusCode();
        var staffId = (await manager.GetFromJsonAsync<JsonElement>("/members")).EnumerateArray()
            .Single(m => m.GetProperty("email").GetString() == staffEmail).GetProperty("userId").GetGuid();
        return (manager, await api.LoginAsync(staffEmail), await api.LoginAsync(residentEmail), staffId);
    }

    private static async Task<Guid> OpenAsync(HttpClient client)
    {
        var response = await client.PostAsJsonAsync("/tickets", new { subject = "Vazamento na garagem", category = "Maintenance", body = "Tem água pingando na vaga 12." });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    private static string? Text(JsonElement of, string name) => of.GetProperty(name).GetString();

    [Fact]
    public async Task Who_opened_a_request_reads_the_name_and_the_role_of_who_answered_and_nothing_else_about_them()
    {
        var (manager, staff, resident, _) = await NewCondoAsync();
        var id = await OpenAsync(resident);
        (await staff.PostAsJsonAsync($"/tickets/{id}/messages", new { body = "Vamos olhar hoje à tarde." })).EnsureSuccessStatusCode();
        (await manager.PostAsJsonAsync($"/tickets/{id}/messages", new { body = "O encanador vem amanhã." })).EnsureSuccessStatusCode();

        var mine = await resident.GetFromJsonAsync<JsonElement>($"/tickets/{id}");
        var theirs = await staff.GetFromJsonAsync<JsonElement>($"/tickets/{id}");

        var read = mine.GetProperty("messages").EnumerateArray().ToList();
        Assert.Equal(["Person", "Team", "Team"], read.Select(m => Text(m, "origin")));
        Assert.Equal([null, "Paula Teixeira", "Dono"], read.Select(m => Text(m, "authorName")));
        Assert.Equal([null, "Staff", "Manager"], read.Select(m => Text(m, "authorRole")));
        Assert.Equal([true, false, false], read.Select(m => m.GetProperty("mine").GetBoolean()));
        // Only the name and the role go out: no identifier, e-mail, phone or unit of who answered.
        Assert.All(read, m => Assert.Equal(["at", "authorName", "authorRole", "body", "id", "mine", "origin"], m.EnumerateObject().Select(p => p.Name).Order()));
        Assert.DoesNotContain("@", mine.GetRawText());
        Assert.Equal(JsonValueKind.Null, mine.GetProperty("events").ValueKind);

        var seen = theirs.GetProperty("messages").EnumerateArray().ToList();
        Assert.Equal(["Bruno Reis", "Paula Teixeira", "Dono"], seen.Select(m => Text(m, "authorName")));
        Assert.Equal([false, true, false], seen.Select(m => m.GetProperty("mine").GetBoolean()));
    }

    [Fact]
    public async Task The_role_kept_with_an_answer_does_not_change_when_its_author_changes_role()
    {
        var (manager, staff, resident, staffId) = await NewCondoAsync();
        var id = await OpenAsync(resident);
        (await staff.PostAsJsonAsync($"/tickets/{id}/messages", new { body = "Vamos olhar hoje à tarde." })).EnsureSuccessStatusCode();

        (await manager.PutAsJsonAsync($"/members/{staffId}/role", new { role = "DeputyManager" })).EnsureSuccessStatusCode();
        var details = await resident.GetFromJsonAsync<JsonElement>($"/tickets/{id}");

        Assert.Equal(("Paula Teixeira", "Staff"), (Text(details.GetProperty("messages")[1], "authorName"), Text(details.GetProperty("messages")[1], "authorRole")));
    }

    [Fact]
    public async Task The_team_reads_what_happened_to_a_request_in_order_and_who_opened_it_does_not()
    {
        var (manager, staff, resident, _) = await NewCondoAsync();
        var id = await OpenAsync(resident);
        (await staff.PutAsJsonAsync($"/tickets/{id}/urgent", new { urgent = true })).EnsureSuccessStatusCode();
        (await staff.PostAsJsonAsync($"/tickets/{id}/messages", new { body = "Vamos olhar hoje à tarde." })).EnsureSuccessStatusCode();
        (await staff.PostAsJsonAsync($"/tickets/{id}/messages", new { body = "O encanador já está aí." })).EnsureSuccessStatusCode();
        (await staff.PutAsJsonAsync($"/tickets/{id}/urgent", new { urgent = false })).EnsureSuccessStatusCode();
        (await manager.PutAsync($"/tickets/{id}/resolve", null)).EnsureSuccessStatusCode();
        (await resident.PostAsJsonAsync($"/tickets/{id}/messages", new { body = "Voltou a pingar." })).EnsureSuccessStatusCode();

        var events = (await manager.GetFromJsonAsync<JsonElement>($"/tickets/{id}")).GetProperty("events").EnumerateArray().ToList();
        var mine = await resident.GetFromJsonAsync<JsonElement>($"/tickets/{id}");

        Assert.Equal(
            [("Opened", "Bruno Reis"), ("MarkedUrgent", "Paula Teixeira"), ("FirstResponse", "Paula Teixeira"), ("UnmarkedUrgent", "Paula Teixeira"), ("Resolved", "Dono"), ("Reopened", "Bruno Reis")],
            events.Select(e => (Text(e, "kind")!, Text(e, "actorName")!)));
        Assert.All(events, e => Assert.False(e.GetProperty("throughAssistant").GetBoolean()));
        Assert.Equal(events.Select(e => e.GetProperty("at").GetDateTimeOffset()).Order(), events.Select(e => e.GetProperty("at").GetDateTimeOffset()));
        Assert.Equal(JsonValueKind.Null, mine.GetProperty("events").ValueKind);
        Assert.DoesNotContain("Paula", mine.GetProperty("ticket").GetRawText());
    }

    [Fact]
    public async Task Someone_of_the_team_who_opens_a_request_writes_in_it_as_the_person_and_reads_its_events()
    {
        var (manager, staff, _, _) = await NewCondoAsync();
        var id = await OpenAsync(staff);
        (await staff.PostAsJsonAsync($"/tickets/{id}/messages", new { body = "Continua." })).EnsureSuccessStatusCode();
        (await manager.PostAsJsonAsync($"/tickets/{id}/messages", new { body = "Visto." })).EnsureSuccessStatusCode();

        var details = await staff.GetFromJsonAsync<JsonElement>($"/tickets/{id}");

        Assert.Equal(["Person", "Person", "Team"], details.GetProperty("messages").EnumerateArray().Select(m => Text(m, "origin")));
        Assert.Equal(["Paula Teixeira", "Paula Teixeira", "Dono"], details.GetProperty("messages").EnumerateArray().Select(m => Text(m, "authorName")));
        Assert.Equal([null, null, "Manager"], details.GetProperty("messages").EnumerateArray().Select(m => Text(m, "authorRole")));
        Assert.Equal(["Opened", "FirstResponse"], details.GetProperty("events").EnumerateArray().Select(e => Text(e, "kind")));
    }
}
