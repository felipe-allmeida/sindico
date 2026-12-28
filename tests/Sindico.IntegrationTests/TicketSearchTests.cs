using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Common.Tenancy;
using Sindico.Common.Time;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Sindico.Tickets.Domain;
using Sindico.Tickets.Endpoints.Tickets;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.IntegrationTests;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class TicketSearchTests(ApiFixture api)
{
    private sealed record Building(Guid CondoId, HttpClient Manager, HttpClient Staff, HttpClient Counselor, HttpClient Resident, HttpClient Neighbor,
        Guid ResidentId, Guid NeighborId);

    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    /// <summary>
    ///     Builds a condo with a manager, a person of the team, a counselor and two residents with names and units.
    /// </summary>
    private async Task<Building> NewCondoAsync()
    {
        var (managerEmail, staffEmail, counselorEmail, residentEmail, neighborEmail) = (Mail("sindico"), Mail("equipe"), Mail("conselho"), Mail("morador"), Mail("vizinho"));
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Busca", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        async Task<Guid> AddAsync(string name, string email, string role) =>
            (await (await manager.PostAsJsonAsync("/members", new { name, email, role })).Content.ReadFromJsonAsync<JsonElement>()).GetProperty("userId").GetGuid();
        await AddAsync("Paula Teixeira", staffEmail, "Staff");
        await api.AddMemberAsync(condoId, counselorEmail, Role.Counselor);
        var residentId = await AddAsync("Bruno Araújo", residentEmail, "Resident");
        var neighborId = await AddAsync("Carla Dias", neighborEmail, "Resident");

        (await manager.PostAsJsonAsync("/units", new { block = "A", numbers = new[] { "301", "502" } })).EnsureSuccessStatusCode();
        var units = (await manager.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray().ToDictionary(u => u.GetProperty("number").GetString()!, u => u.GetProperty("id").GetGuid());
        (await manager.PutAsJsonAsync($"/units/{units["301"]}/residents/{residentId}", new { kind = "Owner" })).EnsureSuccessStatusCode();
        (await manager.PutAsJsonAsync($"/units/{units["502"]}/residents/{neighborId}", new { kind = "Tenant" })).EnsureSuccessStatusCode();

        return new Building(condoId, manager, await api.LoginAsync(staffEmail), await api.LoginAsync(counselorEmail), await api.LoginAsync(residentEmail),
            await api.LoginAsync(neighborEmail), residentId, neighborId);
    }

    /// <summary>
    ///     Saves a request as if it had been opened at the given instant, which the API never lets a person choose.
    /// </summary>
    private async Task<Guid> SeedAsync(Guid condoId, Guid userId, string subject, DateTimeOffset openedAt, string category = "Maintenance")
    {
        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var ticket = Ticket.Open(userId, subject, category, openedAt).Value!;
        db.Add(ticket);
        db.Add(TicketMessage.Create(ticket.Id, userId, fromTeam: false, "Mensagem de abertura.", openedAt).Value!);
        await db.SaveChangesAsync();
        return ticket.Id;
    }

    private static async Task<JsonElement> SearchAsync(HttpClient client, string query = "") =>
        await client.GetFromJsonAsync<JsonElement>($"/tickets/search{(query.Length > 0 ? "?" + query : "")}");

    private static List<string> Subjects(JsonElement page) =>
        [.. page.GetProperty("items").EnumerateArray().Select(i => i.GetProperty("ticket").GetProperty("subject").GetString()!)];

    private static (int All, int Open, int Answered, int Resolved) Counts(JsonElement page)
    {
        var c = page.GetProperty("counts");
        return (c.GetProperty("all").GetInt32(), c.GetProperty("open").GetInt32(), c.GetProperty("answered").GetInt32(), c.GetProperty("resolved").GetInt32());
    }

    /// <summary>
    ///     Opens the requests every filter test reads: one urgent, one overdue, one answered, one resolved and one old.
    /// </summary>
    private async Task<Building> WithRequestsAsync()
    {
        var b = await NewCondoAsync();
        var now = api.Clock.GetUtcNow();
        var gas = await SeedAsync(b.CondoId, b.ResidentId, "Cheiro de gás", now.AddMinutes(-5));
        await SeedAsync(b.CondoId, b.ResidentId, "Portão não fecha", now.AddDays(-10));
        var bill = await SeedAsync(b.CondoId, b.NeighborId, "Boleto em dobro", now.AddMinutes(-4), "Billing");
        var noise = await SeedAsync(b.CondoId, b.NeighborId, "Barulho à noite", now.AddMinutes(-3), "Neighbors");
        await SeedAsync(b.CondoId, b.NeighborId, "Ata de 2025", now.AddDays(-200), "Documents");
        (await b.Manager.PutAsJsonAsync($"/tickets/{gas}/urgent", new { urgent = true })).EnsureSuccessStatusCode();
        (await b.Manager.PostAsJsonAsync($"/tickets/{bill}/messages", new { body = "Vamos conferir com a administradora." })).EnsureSuccessStatusCode();
        (await b.Manager.PutAsync($"/tickets/{noise}/resolve", null)).EnsureSuccessStatusCode();
        return b;
    }

    [Fact]
    public async Task Each_filter_narrows_the_list_alone_and_together_with_the_others()
    {
        var b = await WithRequestsAsync();

        var all = await SearchAsync(b.Manager);
        var open = await SearchAsync(b.Manager, "status=Open");
        var urgent = await SearchAsync(b.Manager, "urgent=true");
        var overdue = await SearchAsync(b.Manager, "overdue=true");
        var categories = await SearchAsync(b.Manager, "category=Billing&category=Neighbors");
        var month = await SearchAsync(b.Manager, "opened=Last30Days");
        var quarter = await SearchAsync(b.Manager, "opened=Last3Months&category=Documents");
        var together = await SearchAsync(b.Manager, "status=Open&overdue=true&category=Maintenance&opened=Last30Days");
        var none = await SearchAsync(b.Manager, "urgent=true&category=Billing");

        // Urgent first, then who waits for the team by deadline, then the others by latest activity.
        Assert.Equal(["Cheiro de gás", "Ata de 2025", "Portão não fecha", "Barulho à noite", "Boleto em dobro"], Subjects(all));
        Assert.Equal(["Cheiro de gás", "Ata de 2025", "Portão não fecha"], Subjects(open));
        Assert.Equal(["Cheiro de gás"], Subjects(urgent));
        Assert.Equal(["Ata de 2025", "Portão não fecha"], Subjects(overdue));
        Assert.Equal(["Barulho à noite", "Boleto em dobro"], Subjects(categories));
        Assert.Equal(4, month.GetProperty("total").GetInt32());
        Assert.DoesNotContain("Ata de 2025", Subjects(month));
        Assert.Empty(Subjects(quarter));
        Assert.Equal(["Portão não fecha"], Subjects(together));
        Assert.Empty(Subjects(none));
        Assert.Equal((0, JsonValueKind.Null), (none.GetProperty("total").GetInt32(), none.GetProperty("next").ValueKind));
    }

    [Fact]
    public async Task The_total_and_the_counts_by_status_follow_every_filter_but_the_status()
    {
        var b = await WithRequestsAsync();

        var all = await SearchAsync(b.Manager);
        var answered = await SearchAsync(b.Manager, "status=Answered");
        var neighbor = await SearchAsync(b.Manager, "status=Open&q=Carla");
        var recent = await SearchAsync(b.Manager, "status=Resolved&opened=Last30Days&category=Neighbors&category=Maintenance");

        Assert.Equal((5, (5, 3, 1, 1)), (all.GetProperty("total").GetInt32(), Counts(all)));
        Assert.Equal((1, (5, 3, 1, 1)), (answered.GetProperty("total").GetInt32(), Counts(answered)));
        Assert.Equal((1, (3, 1, 1, 1)), (neighbor.GetProperty("total").GetInt32(), Counts(neighbor)));
        Assert.Equal((1, (3, 2, 0, 1)), (recent.GetProperty("total").GetInt32(), Counts(recent)));
    }

    [Theory]
    [InlineData("")]
    [InlineData("sort=Newest")]
    [InlineData("sort=Oldest")]
    public async Task The_next_stretches_neither_repeat_nor_skip_a_request_even_when_one_is_opened_in_between(string sort)
    {
        var b = await NewCondoAsync();
        var start = api.Clock.GetUtcNow().AddDays(-3);
        List<Guid> seeded = [];
        for (var i = 0; i < 45; i++) seeded.Add(await SeedAsync(b.CondoId, i % 2 == 0 ? b.ResidentId : b.NeighborId, $"Pedido {i:00}", start.AddMinutes(i)));

        List<Guid> seen = [];
        var first = await SearchAsync(b.Manager, sort);
        seen.AddRange(first.GetProperty("items").EnumerateArray().Select(i => i.GetProperty("ticket").GetProperty("id").GetGuid()));
        var newcomer = await SeedAsync(b.CondoId, b.ResidentId, "Chegou no meio", api.Clock.GetUtcNow());
        var page = first;
        var stretches = 1;
        while (page.GetProperty("next").ValueKind != JsonValueKind.Null)
        {
            page = await SearchAsync(b.Manager, $"{sort}{(sort.Length > 0 ? "&" : "")}after={page.GetProperty("next").GetInt64()}");
            seen.AddRange(page.GetProperty("items").EnumerateArray().Select(i => i.GetProperty("ticket").GetProperty("id").GetGuid()));
            stretches++;
        }

        // From the oldest, the seeded order; from the newest, its reverse; by priority, the deadline and then the latest activity.
        var opened = seeded.Select((id, i) => (Id: id, At: start.AddMinutes(i))).ToList();
        var expected = sort switch
        {
            "sort=Newest" => Enumerable.Reverse(seeded).ToList(),
            "sort=Oldest" => seeded,
            _ => [.. opened.OrderBy(t => BusinessClock.Add(t.At, TimeSpan.FromHours(4))).ThenByDescending(t => t.At).Select(t => t.Id)],
        };
        // The newcomer has the last deadline and is the last opened, so only from the newest it belongs before what was already read.
        if (sort != "sort=Newest") expected = [.. expected, newcomer];
        Assert.Equal(SearchTickets.PageSize, first.GetProperty("items").GetArrayLength());
        Assert.Equal(45, first.GetProperty("total").GetInt32());
        Assert.Equal(expected, seen);
        Assert.Equal(3, stretches);
        Assert.Equal(46, page.GetProperty("total").GetInt32());
    }

    [Fact]
    public async Task The_search_finds_by_subject_protocol_person_and_unit_whatever_the_capitals_and_accents()
    {
        var b = await WithRequestsAsync();
        var protocol = (await SearchAsync(b.Manager, "q=Boleto")).GetProperty("items")[0].GetProperty("ticket").GetProperty("number").GetInt64();

        Assert.Equal(["Cheiro de gás"], Subjects(await SearchAsync(b.Manager, "q=GAS")));
        Assert.Equal(["Portão não fecha"], Subjects(await SearchAsync(b.Staff, "q=portao%20nao")));
        Assert.Equal(["Boleto em dobro"], Subjects(await SearchAsync(b.Manager, $"q={protocol}")));
        Assert.Equal(["Boleto em dobro"], Subjects(await SearchAsync(b.Manager, $"q=%23{protocol}")));
        Assert.Equal(["Cheiro de gás", "Portão não fecha"], Subjects(await SearchAsync(b.Manager, "q=bruno%20araujo")));
        Assert.Equal(["Ata de 2025", "Barulho à noite", "Boleto em dobro"], Subjects(await SearchAsync(b.Staff, "q=a%20502")));
        Assert.Empty(Subjects(await SearchAsync(b.Manager, "q=inexistente")));
    }

    [Fact]
    public async Task A_line_carries_who_opened_the_unit_and_the_last_message_for_the_team()
    {
        var b = await WithRequestsAsync();
        var bill = (await SearchAsync(b.Manager, "q=Boleto")).GetProperty("items")[0];
        var asStaff = (await SearchAsync(b.Staff, "q=Boleto")).GetProperty("items")[0];
        var gas = (await SearchAsync(b.Staff, "q=gás")).GetProperty("items")[0];

        Assert.Equal("Carla Dias", bill.GetProperty("openerName").GetString());
        Assert.Equal(("", "A", "502"), (bill.GetProperty("units")[0].GetProperty("part").GetString(), bill.GetProperty("units")[0].GetProperty("block").GetString(), bill.GetProperty("units")[0].GetProperty("number").GetString()));
        var mine = bill.GetProperty("lastMessage");
        Assert.Equal((true, true, "Vamos conferir com a administradora."), (mine.GetProperty("fromTeam").GetBoolean(), mine.GetProperty("mine").GetBoolean(), mine.GetProperty("excerpt").GetString()));
        var colleague = asStaff.GetProperty("lastMessage");
        Assert.Equal((true, false), (colleague.GetProperty("fromTeam").GetBoolean(), colleague.GetProperty("mine").GetBoolean()));
        Assert.False(string.IsNullOrEmpty(colleague.GetProperty("authorName").GetString()));
        var opening = gas.GetProperty("lastMessage");
        Assert.Equal((false, false, JsonValueKind.Null, "Mensagem de abertura."),
            (opening.GetProperty("fromTeam").GetBoolean(), opening.GetProperty("mine").GetBoolean(), opening.GetProperty("authorName").ValueKind, opening.GetProperty("excerpt").GetString()));
    }

    [Theory]
    [InlineData("")]
    [InlineData("status=Open")]
    [InlineData("urgent=true")]
    [InlineData("overdue=true")]
    [InlineData("category=Maintenance&category=Billing&category=Neighbors&category=Documents")]
    [InlineData("opened=ThisYear")]
    [InlineData("sort=Oldest")]
    [InlineData("q=Carla")]
    [InlineData("q=502")]
    [InlineData("q=o")]
    public async Task A_resident_receives_only_their_own_requests_under_any_filter_and_nothing_about_a_neighbour(string query)
    {
        var b = await WithRequestsAsync();

        var page = await SearchAsync(b.Resident, query);
        var raw = page.GetRawText();

        Assert.All(page.GetProperty("items").EnumerateArray(), i =>
        {
            Assert.Equal(b.ResidentId, i.GetProperty("ticket").GetProperty("openedByUserId").GetGuid());
            Assert.Equal(JsonValueKind.Null, i.GetProperty("openerName").ValueKind);
            Assert.Empty(i.GetProperty("units").EnumerateArray());
            Assert.Equal(JsonValueKind.Null, i.GetProperty("lastMessage").GetProperty("authorName").ValueKind);
        });
        Assert.True(Counts(page).All <= 2);
        Assert.True(page.GetProperty("total").GetInt32() <= 2);
        // The unit numbers are looked for as whole JSON strings: bare digits also turn up inside ids and timestamps.
        Assert.All(["Carla", "Bruno", "Paula", "Boleto", "Barulho", "Ata de 2025", "\"502\"", "\"301\""], s => Assert.DoesNotContain(s, raw));
    }

    [Fact]
    public async Task Each_role_reads_what_it_may_and_a_protocol_of_another_person_is_no_place_to_continue_from()
    {
        var b = await WithRequestsAsync();
        (await b.Counselor.PostAsJsonAsync("/tickets", new { subject = "Pauta do conselho", category = "Other", body = "Incluir na próxima reunião." })).EnsureSuccessStatusCode();
        (await b.Manager.PostAsJsonAsync($"/tickets/{(await SearchAsync(b.Resident, "q=Portão")).GetProperty("items")[0].GetProperty("ticket").GetProperty("id").GetGuid()}/messages", new { body = "Técnico agendado." })).EnsureSuccessStatusCode();
        var foreign = (await SearchAsync(b.Manager, "q=Boleto")).GetProperty("items")[0].GetProperty("ticket").GetProperty("number").GetInt64();
        var (other, _) = (await NewCondoAsync(), 0);

        var manager = await SearchAsync(b.Manager);
        var staff = await SearchAsync(b.Staff);
        var counselor = await SearchAsync(b.Counselor);
        var resident = await SearchAsync(b.Resident);
        var elsewhere = await SearchAsync(other.Manager);

        Assert.Equal((6, 6), (manager.GetProperty("total").GetInt32(), staff.GetProperty("total").GetInt32()));
        Assert.All(staff.GetProperty("items").EnumerateArray(), i => Assert.NotEqual(JsonValueKind.Null, i.GetProperty("openerName").ValueKind));
        // The counselor oversees the manager but does not handle requests: only their own, without names.
        Assert.Equal(["Pauta do conselho"], Subjects(counselor));
        Assert.Equal(JsonValueKind.Null, counselor.GetProperty("items")[0].GetProperty("openerName").ValueKind);
        Assert.Equal(2, resident.GetProperty("total").GetInt32());
        // The resident reads that the team answered, not who of the team did.
        var answered = resident.GetProperty("items").EnumerateArray().Single(i => i.GetProperty("ticket").GetProperty("subject").GetString() == "Portão não fecha").GetProperty("lastMessage");
        Assert.Equal((true, "Técnico agendado.", JsonValueKind.Null), (answered.GetProperty("fromTeam").GetBoolean(), answered.GetProperty("excerpt").GetString(), answered.GetProperty("authorName").ValueKind));
        Assert.Equal((0, 0), (elsewhere.GetProperty("total").GetInt32(), elsewhere.GetProperty("items").GetArrayLength()));
        Assert.Equal(HttpStatusCode.BadRequest, (await b.Resident.GetAsync($"/tickets/search?after={foreign}")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await other.Manager.GetAsync($"/tickets/search?after={foreign}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await b.Manager.GetAsync($"/tickets/search?after={foreign}")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonymous().GetAsync("/tickets/search")).StatusCode);
    }

    [Theory]
    [InlineData("status=Sleeping")]
    [InlineData("status=1")]
    [InlineData("category=Party")]
    [InlineData("category=Billing&category=2")]
    [InlineData("opened=Forever")]
    [InlineData("sort=Random")]
    [InlineData("after=999999999999")]
    public async Task An_unknown_filter_order_or_place_is_refused(string query)
    {
        var b = await NewCondoAsync();

        Assert.Equal(HttpStatusCode.BadRequest, (await b.Manager.GetAsync($"/tickets/search?{query}")).StatusCode);
    }
}
