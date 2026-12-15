using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Audit.Domain;
using Sindico.Common.Tenancy;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.IntegrationTests;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class PollTests(ApiFixture api)
{
    private sealed record Person(HttpClient Client, Guid Id);

    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";
    private static DateOnly Today => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(-3));
    private static string Iso(DateOnly date) => date.ToString("yyyy-MM-dd");

    private async Task<(HttpClient Manager, Guid CondoId)> NewCondoAsync()
    {
        var email = Mail("sindico");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Enquete", email);
        return (await api.LoginAsync(email), condoId);
    }

    private static async Task<List<Guid>> UnitsAsync(HttpClient manager, string part, int count)
    {
        (await manager.PostAsJsonAsync("/units", new { part, numbers = Enumerable.Range(1, count).Select(i => $"{i}") })).EnsureSuccessStatusCode();
        return [.. (await manager.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray()
            .Where(u => u.GetProperty("part").GetString() == part).Select(u => u.GetProperty("id").GetGuid())];
    }

    private async Task<Person> PersonAsync(HttpClient manager, string kind, params Guid[] units)
    {
        var email = Mail("morador");
        var added = await manager.PostAsJsonAsync("/members", new { name = "Pessoa", email, role = "Resident" });
        added.EnsureSuccessStatusCode();
        var id = (await added.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("userId").GetGuid();
        foreach (var unit in units) (await manager.PutAsJsonAsync($"/units/{unit}/residents/{id}", new { kind })).EnsureSuccessStatusCode();
        return new Person(await api.LoginAsync(email), id);
    }

    private static Task<HttpResponseMessage> OpenAsync(HttpClient client, string? counting = null, bool ownersOnly = false, string question = "Trocar o piso do hall?") =>
        client.PostAsJsonAsync("/building/polls", new { question, options = new[] { "Sim", "Não" }, counting, ownersOnly, lastDay = Iso(Today.AddDays(7)) });

    private static async Task<(Guid Id, Guid[] Options)> OpenedAsync(Task<HttpResponseMessage> opening)
    {
        var response = await opening;
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var poll = await response.Content.ReadFromJsonAsync<JsonElement>();
        return (poll.GetProperty("id").GetGuid(), [.. poll.GetProperty("options").EnumerateArray().Select(o => o.GetProperty("id").GetGuid())]);
    }

    private static Task<HttpResponseMessage> VoteAsync(HttpClient client, Guid poll, Guid option) =>
        client.PutAsJsonAsync($"/building/polls/{poll}/vote", new { optionId = option });

    private static async Task<JsonElement> ReadAsync(HttpClient client, Guid poll) =>
        (await client.GetFromJsonAsync<JsonElement>("/building/polls")).EnumerateArray().Single(p => p.GetProperty("id").GetGuid() == poll);

    private static async Task<(HttpStatusCode, string?)> RefusalOf(HttpResponseMessage response) =>
        (response.StatusCode, (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString());

    private static int[] CountsOf(JsonElement poll) => [.. poll.GetProperty("result").GetProperty("counts").EnumerateArray().Select(c => c.GetInt32())];
    private static Guid[] Ids(JsonElement list, string name) => [.. list.GetProperty(name).EnumerateArray().Select(x => x.GetGuid())];

    [Fact]
    public async Task The_team_opens_a_poll_and_the_whole_building_sees_it_newest_first()
    {
        var (manager, _) = await NewCondoAsync();
        var units = await UnitsAsync(manager, "", 2);
        var resident = await PersonAsync(manager, "Tenant", units[0]);

        var (first, _) = await OpenedAsync(OpenAsync(manager));
        var (second, _) = await OpenedAsync(OpenAsync(manager, "Person", question: " Qual  cor? "));
        var list = (await resident.Client.GetFromJsonAsync<JsonElement>("/building/polls")).EnumerateArray().ToList();

        Assert.Equal([second, first], list.Select(p => p.GetProperty("id").GetGuid()));
        Assert.Equal(("Qual cor?", "Person", true), (list[0].GetProperty("question").GetString(), list[0].GetProperty("counting").GetString(), list[0].GetProperty("isOpen").GetBoolean()));
        Assert.Equal(("Unit", 0, 1), (list[1].GetProperty("counting").GetString(), list[1].GetProperty("voted").GetInt32(), list[1].GetProperty("voters").GetInt32()));
        Assert.Equal(["Sim", "Não"], list[1].GetProperty("options").EnumerateArray().Select(o => o.GetProperty("text").GetString()));
        Assert.Equal(JsonValueKind.Null, list[1].GetProperty("result").ValueKind);
        Assert.Equal(JsonValueKind.Null, list[1].GetProperty("closedAt").ValueKind);
        Assert.Equal(units[0], Assert.Single(list[1].GetProperty("mine").EnumerateArray()).GetProperty("voterId").GetGuid());
        Assert.Equal(resident.Id, Assert.Single(list[0].GetProperty("mine").EnumerateArray()).GetProperty("voterId").GetGuid());
    }

    [Fact]
    public async Task Counting_by_unit_the_last_answer_of_the_unit_stays_and_neighbours_of_the_unit_do_not_see_the_choice()
    {
        var (manager, _) = await NewCondoAsync();
        var units = await UnitsAsync(manager, "", 3);
        var ana = await PersonAsync(manager, "Owner", units[0], units[1]);
        var beto = await PersonAsync(manager, "Tenant", units[0]);
        var (poll, options) = await OpenedAsync(OpenAsync(manager));

        var voted = await VoteAsync(ana.Client, poll, options[0]);
        var seenByBeto = Assert.Single((await ReadAsync(beto.Client, poll)).GetProperty("mine").EnumerateArray());
        (await VoteAsync(beto.Client, poll, options[1])).EnsureSuccessStatusCode();
        var seenByAna = await ReadAsync(ana.Client, poll);
        var turnout = await manager.GetFromJsonAsync<JsonElement>($"/building/polls/{poll}/turnout");

        Assert.Equal(HttpStatusCode.OK, voted.StatusCode);
        Assert.Equal(2, (await voted.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("voted").GetInt32());
        Assert.True(seenByBeto.GetProperty("voted").GetBoolean());
        Assert.Equal(JsonValueKind.Null, seenByBeto.GetProperty("optionId").ValueKind);
        var mine = seenByAna.GetProperty("mine").EnumerateArray().ToDictionary(m => m.GetProperty("voterId").GetGuid(), m => m.GetProperty("optionId"));
        Assert.Equal(JsonValueKind.Null, mine[units[0]].ValueKind);
        Assert.Equal(options[0], mine[units[1]].GetGuid());
        Assert.Equal((2, 2), (seenByAna.GetProperty("voted").GetInt32(), seenByAna.GetProperty("voters").GetInt32()));
        Assert.Equal(units[..2].Order(), Ids(turnout, "voted").Order());
        Assert.Empty(Ids(turnout, "missing"));
        Assert.Equal([units[2]], Ids(turnout, "unitsWithoutVoter"));
        Assert.DoesNotContain(options[0].ToString(), turnout.GetRawText());
        Assert.DoesNotContain(options[1].ToString(), turnout.GetRawText());
    }

    [Fact]
    public async Task The_count_appears_with_five_people_and_every_vote_counts_after_closing()
    {
        var (manager, _) = await NewCondoAsync();
        var people = new List<Person>();
        foreach (var unit in await UnitsAsync(manager, "", 10)) people.Add(await PersonAsync(manager, "Owner", unit));
        var (poll, options) = await OpenedAsync(OpenAsync(manager));

        foreach (var person in people[..4]) (await VoteAsync(person.Client, poll, options[0])).EnsureSuccessStatusCode();
        var four = await ReadAsync(manager, poll);
        (await VoteAsync(people[4].Client, poll, options[0])).EnsureSuccessStatusCode();
        (await VoteAsync(people[5].Client, poll, options[1])).EnsureSuccessStatusCode();
        var six = await ReadAsync(people[9].Client, poll);
        var together = await Task.WhenAll(people[6..].Select(p => VoteAsync(p.Client, poll, options[1])));
        var ten = await ReadAsync(manager, poll);
        var closed = await manager.PutAsync($"/building/polls/{poll}/close", null);
        var final = await ReadAsync(manager, poll);
        var seenByResident = await ReadAsync(people[0].Client, poll);

        Assert.Equal((4, JsonValueKind.Null), (four.GetProperty("voted").GetInt32(), four.GetProperty("result").ValueKind));
        Assert.Equal(6, six.GetProperty("voted").GetInt32());
        Assert.Equal([5, 0], CountsOf(six));
        Assert.True(six.GetProperty("result").GetProperty("partial").GetBoolean());
        Assert.All(together, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));
        Assert.Equal([5, 5], CountsOf(ten));
        Assert.Equal(HttpStatusCode.OK, closed.StatusCode);
        Assert.False(final.GetProperty("isOpen").GetBoolean());
        Assert.Equal(JsonValueKind.String, final.GetProperty("closedAt").ValueKind);
        Assert.False(final.GetProperty("result").GetProperty("partial").GetBoolean());
        Assert.Equal([5, 5], CountsOf(final));
        Assert.Equal([5, 5], CountsOf(seenByResident));
    }

    /// <summary>
    ///     Verifies that the sixth person, who waits while the fifth one publishes the count, does not publish again.
    /// </summary>
    [Fact]
    public async Task Two_votes_that_wait_for_each_other_do_not_move_the_count_by_one_person()
    {
        var (manager, _) = await NewCondoAsync();
        var people = new List<Person>();
        foreach (var unit in await UnitsAsync(manager, "", 6)) people.Add(await PersonAsync(manager, "Owner", unit));
        var (poll, options) = await OpenedAsync(OpenAsync(manager));
        foreach (var person in people[..4]) (await VoteAsync(person.Client, poll, options[0])).EnsureSuccessStatusCode();

        await using var scope = api.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        Task<HttpResponseMessage[]> waiting;
        await using (var transaction = await db.Database.BeginTransactionAsync())
        {
            await db.Database.ExecuteSqlAsync($"SELECT id FROM polls WITH (UPDLOCK, ROWLOCK) WHERE id = {poll}");
            waiting = Task.WhenAll(people[4..].Select(p => VoteAsync(p.Client, poll, options[0])));
            await Task.Delay(TimeSpan.FromSeconds(1));
            Assert.False(waiting.IsCompleted);
            await transaction.CommitAsync();
        }

        Assert.All(await waiting, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));
        var after = await ReadAsync(manager, poll);
        Assert.Equal((6, 5), (after.GetProperty("voted").GetInt32(), after.GetProperty("result").GetProperty("votes").GetInt32()));
    }

    [Fact]
    public async Task Only_who_has_a_unit_votes_and_only_until_the_poll_closes()
    {
        var (manager, _) = await NewCondoAsync();
        var units = await UnitsAsync(manager, "", 2);
        var owner = await PersonAsync(manager, "Owner", units[0]);
        var tenant = await PersonAsync(manager, "Tenant", units[0]);
        var shortStay = await PersonAsync(manager, "Operator", units[1]);
        var (poll, options) = await OpenedAsync(OpenAsync(manager, "Person", ownersOnly: true));

        Assert.Equal((HttpStatusCode.Forbidden, "building.poll_owners_only"), await RefusalOf(await VoteAsync(tenant.Client, poll, options[0])));
        Assert.Equal((HttpStatusCode.Forbidden, "building.poll_cannot_vote"), await RefusalOf(await VoteAsync(shortStay.Client, poll, options[0])));
        Assert.Equal((HttpStatusCode.Forbidden, "building.poll_cannot_vote"), await RefusalOf(await VoteAsync(manager, poll, options[0])));
        Assert.Equal((HttpStatusCode.BadRequest, "building.poll_option_not_found"), await RefusalOf(await VoteAsync(owner.Client, poll, Guid.NewGuid())));
        Assert.Equal((HttpStatusCode.NotFound, "building.poll_not_found"), await RefusalOf(await VoteAsync(owner.Client, Guid.NewGuid(), options[0])));
        (await VoteAsync(owner.Client, poll, options[0])).EnsureSuccessStatusCode();
        (await VoteAsync(owner.Client, poll, options[1])).EnsureSuccessStatusCode();
        Assert.Equal(1, (await ReadAsync(manager, poll)).GetProperty("voted").GetInt32());

        (await manager.PutAsync($"/building/polls/{poll}/close", null)).EnsureSuccessStatusCode();
        Assert.Equal((HttpStatusCode.Conflict, "building.poll_closed"), await RefusalOf(await VoteAsync(owner.Client, poll, options[0])));
        Assert.Equal((HttpStatusCode.Conflict, "building.poll_closed"), await RefusalOf(await manager.PutAsync($"/building/polls/{poll}/close", null)));
        Assert.Equal((HttpStatusCode.Conflict, "building.poll_closed"),
            await RefusalOf(await manager.PutAsJsonAsync($"/building/polls/{poll}/last-day", new { lastDay = Iso(Today.AddDays(9)) })));
        Assert.Equal(JsonValueKind.Null, (await ReadAsync(manager, poll)).GetProperty("result").ValueKind);
    }

    [Fact]
    public async Task The_last_day_moves_and_bad_requests_are_refused()
    {
        var (manager, _) = await NewCondoAsync();
        var (poll, _) = await OpenedAsync(OpenAsync(manager));

        var moved = await manager.PutAsJsonAsync($"/building/polls/{poll}/last-day", new { lastDay = Iso(Today.AddDays(2)) });

        Assert.Equal(Iso(Today.AddDays(2)), (await moved.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("lastDay").GetString());
        Assert.Equal((HttpStatusCode.BadRequest, "building.poll_last_day_invalid"), await RefusalOf(await manager.PutAsJsonAsync($"/building/polls/{poll}/last-day", new { })));
        Assert.Equal((HttpStatusCode.BadRequest, "building.poll_counting_invalid"), await RefusalOf(await OpenAsync(manager, "2")));
        Assert.Equal((HttpStatusCode.BadRequest, "building.poll_question_required"), await RefusalOf(await OpenAsync(manager, question: " ")));
        Assert.Equal((HttpStatusCode.BadRequest, "building.poll_option_count"),
            await RefusalOf(await manager.PostAsJsonAsync("/building/polls", new { question = "Piso?", lastDay = Iso(Today.AddDays(2)) })));
    }

    [Fact]
    public async Task Residents_do_not_run_polls_and_another_condo_does_not_see_them()
    {
        var (manager, condoId) = await NewCondoAsync();
        var units = await UnitsAsync(manager, "", 1);
        var resident = await PersonAsync(manager, "Owner", units[0]);
        var staffEmail = Mail("equipe");
        await api.AddMemberAsync(condoId, staffEmail, Role.Staff);
        var staff = await api.LoginAsync(staffEmail);
        var (stranger, _) = await NewCondoAsync();
        var (poll, options) = await OpenedAsync(OpenAsync(staff));
        var lastDay = new { lastDay = Iso(Today.AddDays(2)) };

        Assert.Equal(HttpStatusCode.Forbidden, (await OpenAsync(resident.Client)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.Client.PutAsync($"/building/polls/{poll}/close", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.Client.PutAsJsonAsync($"/building/polls/{poll}/last-day", lastDay)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.Client.GetAsync($"/building/polls/{poll}/turnout")).StatusCode);

        Assert.Empty((await stranger.GetFromJsonAsync<JsonElement>("/building/polls")).EnumerateArray());
        Assert.Equal(HttpStatusCode.NotFound, (await VoteAsync(stranger, poll, options[0])).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.PutAsync($"/building/polls/{poll}/close", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.PutAsJsonAsync($"/building/polls/{poll}/last-day", lastDay)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.GetAsync($"/building/polls/{poll}/turnout")).StatusCode);
    }

    [Fact]
    public async Task The_change_log_tells_who_opened_the_poll_and_nothing_about_the_votes()
    {
        var (manager, condoId) = await NewCondoAsync();
        var units = await UnitsAsync(manager, "", 5);
        var people = new List<Person>();
        foreach (var unit in units) people.Add(await PersonAsync(manager, "Owner", unit));
        var (poll, options) = await OpenedAsync(OpenAsync(manager));
        foreach (var person in people) (await VoteAsync(person.Client, poll, options[0])).EnsureSuccessStatusCode();
        var counts = CountsOf(await ReadAsync(manager, poll));
        Assert.Equal([5, 0], counts);

        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        var log = await scope.ServiceProvider.GetRequiredService<AppDbContext>().Set<ChangeLogEntry>().AsNoTracking().ToListAsync();

        Assert.Single(log, e => e.EntityId == poll.ToString());
        Assert.DoesNotContain(log, e => people.Any(p => p.Id == e.ActorUserId));
        Assert.DoesNotContain(log, e => e.ChangesJson.Contains(options[0].ToString(), StringComparison.OrdinalIgnoreCase));
    }
}
