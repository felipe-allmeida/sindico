using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Common.Tenancy;
using Sindico.Conversation.Domain;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Sindico.Tickets.Domain;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.IntegrationTests;

/// <summary>
///     Covers the numbers of the home screen counted between two dates, with the period before them.
/// </summary>
[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class PeriodTests(ApiFixture api)
{
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private static string Text(DateOnly day) => day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    /// <summary>
    ///     Returns the address of a route counted over the last eight days, which are compared with the eight before.
    /// </summary>
    private string LastEight(string route) => $"{route}?from={Text(api.Today.AddDays(-7))}&to={Text(api.Today)}";

    private async Task<(HttpClient Manager, Guid CondoId, Guid ManagerId)> NewCondoAsync(string name)
    {
        var email = Mail("sindico");
        var (condoId, managerId) = await api.RegisterCondoAsync(name, email);
        return (await api.LoginAsync(email), condoId, managerId);
    }

    /// <summary>
    ///     Records what only the server clock stamps, at the instants a test needs.
    /// </summary>
    private async Task SeedAsync(Guid condoId, params object[] rows)
    {
        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        db.AddRange(rows);
        await db.SaveChangesAsync();
    }

    private static Ticket Opened(Guid by, DateTimeOffset at, string category, DateTimeOffset? resolvedAt = null)
    {
        var ticket = Ticket.Open(by, "Portão", category, at).Value!;
        if (resolvedAt is { } resolved) ticket.Resolve(resolved);
        return ticket;
    }

    private static ChatMessage Asked(Guid by, DateTimeOffset at, ChatOutcome outcome, ChatTopic? topic = null) =>
        new(by, fromPerson: true, "pergunta", 0, at, outcome, topic: topic);

    [Fact]
    public async Task The_requests_are_counted_between_two_dates_with_the_period_before()
    {
        var (manager, condoId, managerId) = await NewCondoAsync("Edifício Período dos Chamados");
        var now = api.Clock.GetUtcNow();
        await SeedAsync(condoId,
            Opened(managerId, now.AddDays(-3), "Maintenance", now.AddDays(-2)),
            Opened(managerId, now.AddDays(-3), "Neighbors"),
            Opened(managerId, now.AddDays(-10), "Maintenance", now.AddDays(-9).AddHours(12)),
            Opened(managerId, now.AddDays(-12), "Maintenance"),
            Opened(managerId, now.AddDays(-20), "Maintenance", now.AddDays(-19)));

        var summary = await manager.GetFromJsonAsync<JsonElement>(LastEight("/tickets/summary"));
        var overview = await manager.GetFromJsonAsync<JsonElement>(LastEight("/tickets/overview"));
        var byDefault = await manager.GetFromJsonAsync<JsonElement>("/tickets/overview");
        var month = await manager.GetFromJsonAsync<JsonElement>("/tickets/summary");
        var (from, to) = (Text(api.Today.AddDays(-7)), Text(api.Today));
        var (previousFrom, previousTo) = (Text(api.Today.AddDays(-15)), Text(api.Today.AddDays(-8)));

        Assert.Equal((2, from, to), (summary.GetProperty("opened").GetInt32(), summary.GetProperty("from").GetString(), summary.GetProperty("to").GetString()));
        var before = summary.GetProperty("previous");
        Assert.Equal((2, previousFrom, previousTo), (before.GetProperty("opened").GetInt32(), before.GetProperty("from").GetString(), before.GetProperty("to").GetString()));
        Assert.Equal(before.GetProperty("opened").GetInt32(),
            before.GetProperty("onTime").GetInt32() + before.GetProperty("late").GetInt32() + before.GetProperty("running").GetInt32() + before.GetProperty("overdue").GetInt32());

        Assert.Equal((8, 2, 1, 24, from, to), (overview.GetProperty("days").GetInt32(), overview.GetProperty("opened").GetInt32(), overview.GetProperty("resolved").GetInt32(),
            overview.GetProperty("averageResolutionHours").GetInt32(), overview.GetProperty("from").GetString(), overview.GetProperty("to").GetString()));
        Assert.Equal(["Maintenance", "Neighbors"], overview.GetProperty("byCategory").EnumerateArray().Select(c => c.GetProperty("category").GetString()).Order());
        var earlier = overview.GetProperty("previous");
        Assert.Equal((2, 1, 36, previousFrom, previousTo), (earlier.GetProperty("opened").GetInt32(), earlier.GetProperty("resolved").GetInt32(),
            earlier.GetProperty("averageResolutionHours").GetInt32(), earlier.GetProperty("from").GetString(), earlier.GetProperty("to").GetString()));
        // What stays unresolved is counted as of now, whatever the period.
        Assert.Equal((2, 2), (overview.GetProperty("stalled").GetInt32(), byDefault.GetProperty("stalled").GetInt32()));

        // Without dates each route keeps the period it had: the last thirty days, and the current month.
        Assert.Equal((30, 5, 3, Text(api.Today.AddDays(-29)), to), (byDefault.GetProperty("days").GetInt32(), byDefault.GetProperty("opened").GetInt32(), byDefault.GetProperty("resolved").GetInt32(),
            byDefault.GetProperty("from").GetString(), byDefault.GetProperty("to").GetString()));
        Assert.Equal(JsonValueKind.Null, byDefault.GetProperty("previous").ValueKind);
        Assert.Equal((Text(api.Today)[..7], Text(new DateOnly(api.Today.Year, api.Today.Month, 1))), (month.GetProperty("month").GetString(), month.GetProperty("from").GetString()));
    }

    [Fact]
    public async Task What_the_assistant_settled_is_counted_between_two_dates_with_the_period_before()
    {
        var (manager, condoId, _) = await NewCondoAsync("Edifício Período da Assistente");
        var now = api.Clock.GetUtcNow();
        var (ana, bia) = (Guid.NewGuid(), Guid.NewGuid());
        await SeedAsync(condoId,
            Asked(ana, now.AddDays(-3), ChatOutcome.Answered, ChatTopic.Booking),
            Asked(ana, now.AddDays(-3).AddMinutes(1), ChatOutcome.None),
            Asked(bia, now.AddDays(-2), ChatOutcome.Answered),
            Asked(bia, now.AddDays(-1), ChatOutcome.RequestOpened),
            Asked(ana, now.AddDays(-10), ChatOutcome.NoAnswer, ChatTopic.BuildingQuestion),
            Asked(ana, now.AddDays(-9), ChatOutcome.Answered, ChatTopic.BuildingQuestion),
            Asked(bia, now.AddDays(-20), ChatOutcome.Answered, ChatTopic.Booking));

        var summary = await manager.GetFromJsonAsync<JsonElement>(LastEight("/conversations/summary"));
        var byDefault = await manager.GetFromJsonAsync<JsonElement>("/conversations/summary");
        var quiet = await manager.GetFromJsonAsync<JsonElement>($"/conversations/summary?from={Text(api.Today.AddDays(-40))}&to={Text(api.Today.AddDays(-30))}");

        Assert.Equal((8, 2, 4, 2, 0, 1, 3), (summary.GetProperty("days").GetInt32(), summary.GetProperty("people").GetInt32(), summary.GetProperty("messages").GetInt32(),
            summary.GetProperty("answered").GetInt32(), summary.GetProperty("noAnswer").GetInt32(), summary.GetProperty("requestsOpened").GetInt32(), summary.GetProperty("asks").GetInt32()));
        Assert.Equal([0, 1, 0, 1], summary.GetProperty("answeredByTopic").EnumerateArray().Select(t => t.GetProperty("count").GetInt32()));
        Assert.Empty(summary.GetProperty("unanswered").EnumerateArray());
        var before = summary.GetProperty("previous");
        Assert.Equal((1, 2, 1, 1, 0, 2, Text(api.Today.AddDays(-15)), Text(api.Today.AddDays(-8))), (before.GetProperty("people").GetInt32(), before.GetProperty("messages").GetInt32(),
            before.GetProperty("answered").GetInt32(), before.GetProperty("noAnswer").GetInt32(), before.GetProperty("requestsOpened").GetInt32(), before.GetProperty("asks").GetInt32(),
            before.GetProperty("from").GetString(), before.GetProperty("to").GetString()));

        Assert.Equal((30, 7, 6), (byDefault.GetProperty("days").GetInt32(), byDefault.GetProperty("messages").GetInt32(), byDefault.GetProperty("asks").GetInt32()));
        Assert.Equal(JsonValueKind.Null, byDefault.GetProperty("previous").ValueKind);
        Assert.Equal((0, 0, JsonValueKind.Null), (quiet.GetProperty("messages").GetInt32(), quiet.GetProperty("asks").GetInt32(), quiet.GetProperty("previous").ValueKind));
    }

    [Fact]
    public async Task The_statement_is_read_between_two_dates_and_a_whole_month_is_compared_with_the_month_before()
    {
        var (manager, _, _) = await NewCondoAsync("Edifício Período das Contas");
        var today = api.Today;
        var month = new DateOnly(today.Year, today.Month, 1).AddMonths(-1);
        var (last, before) = (month.AddMonths(1).AddDays(-1), month.AddMonths(-1));
        async Task Record(DateOnly date, string category, long cents) =>
            (await manager.PostAsJsonAsync("/finance/entries", new { date = Text(date), description = "Lançamento", category, amountCents = cents })).EnsureSuccessStatusCode();
        await Record(month, "Fees", 1000);
        await Record(last, "Utilities", 300);
        await Record(before, "Fees", 70);
        await Record(month.AddDays(-1), "Utilities", 20);
        await Record(before.AddDays(-1), "Fees", 5);
        await Record(today, "Fees", 9);

        var whole = await manager.GetFromJsonAsync<JsonElement>($"/finance/statement?from={Text(month)}&to={Text(last)}");
        var days = await manager.GetFromJsonAsync<JsonElement>($"/finance/statement?from={Text(month.AddDays(1))}&to={Text(last)}");
        var byMonth = await manager.GetFromJsonAsync<JsonElement>($"/finance/statement?month={Text(month)[..7]}");
        var empty = await manager.GetFromJsonAsync<JsonElement>($"/finance/statement?from={Text(before.AddMonths(-3))}&to={Text(before.AddMonths(-3))}");

        Assert.Equal((1000, 300, 700, 2, Text(month)[..7], Text(month), Text(last)), (whole.GetProperty("incomeCents").GetInt64(), whole.GetProperty("expenseCents").GetInt64(),
            whole.GetProperty("resultCents").GetInt64(), whole.GetProperty("entries").GetArrayLength(), whole.GetProperty("month").GetString(), whole.GetProperty("from").GetString(), whole.GetProperty("to").GetString()));
        var previous = whole.GetProperty("previous");
        Assert.Equal((70, 20, 50, Text(before), Text(month.AddDays(-1))), (previous.GetProperty("incomeCents").GetInt64(), previous.GetProperty("expenseCents").GetInt64(),
            previous.GetProperty("resultCents").GetInt64(), previous.GetProperty("from").GetString(), previous.GetProperty("to").GetString()));
        // A period that is not a whole month is compared with as many days before it.
        Assert.Equal((0, 300, 1), (days.GetProperty("incomeCents").GetInt64(), days.GetProperty("expenseCents").GetInt64(), days.GetProperty("entries").GetArrayLength()));
        Assert.Equal((1000, 20, Text(month)), (days.GetProperty("previous").GetProperty("incomeCents").GetInt64(), days.GetProperty("previous").GetProperty("expenseCents").GetInt64(), days.GetProperty("previous").GetProperty("to").GetString()));
        // The month in the address still works and gives the same numbers.
        Assert.Equal((1000L, 300L, 70L), (byMonth.GetProperty("incomeCents").GetInt64(), byMonth.GetProperty("expenseCents").GetInt64(), byMonth.GetProperty("previous").GetProperty("incomeCents").GetInt64()));
        Assert.Equal((0, JsonValueKind.Null), (empty.GetProperty("entries").GetArrayLength(), empty.GetProperty("previous").ValueKind));
    }

    public static TheoryData<string, string> BadPeriods()
    {
        var data = new TheoryData<string, string>();
        string[] routes = ["/tickets/summary", "/tickets/overview", "/conversations/summary", "/finance/statement"];
        string[] queries =
        [
            "from=2026-12-01", "to=2026-12-01", "from=2026-12-02&to=2026-12-01", "from=2026-12-01&to=2999-01-01",
            "from=2025-01-01&to=2026-12-01", "from=dezembro&to=2026-12-01", "from=01/12/2026&to=02/12/2026",
        ];
        foreach (var route in routes)
            foreach (var query in queries)
                data.Add(route, query);
        return data;
    }

    [Theory]
    [MemberData(nameof(BadPeriods))]
    public async Task Dates_that_are_no_period_are_refused_in_portuguese(string route, string query)
    {
        var (manager, _, _) = await NewCondoAsync("Edifício Período Errado");

        var response = await manager.GetAsync($"{route}?{query}");
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal((HttpStatusCode.BadRequest, "period.invalid"), (response.StatusCode, problem.GetProperty("error_code").GetString()));
        Assert.StartsWith("Período inválido.", problem.GetProperty("title").GetString());
    }

    [Theory]
    [InlineData(Role.Manager, HttpStatusCode.OK, HttpStatusCode.OK)]
    [InlineData(Role.DeputyManager, HttpStatusCode.OK, HttpStatusCode.OK)]
    [InlineData(Role.Staff, HttpStatusCode.OK, HttpStatusCode.OK)]
    [InlineData(Role.Counselor, HttpStatusCode.OK, HttpStatusCode.Forbidden)]
    [InlineData(Role.Resident, HttpStatusCode.OK, HttpStatusCode.Forbidden)]
    public async Task A_period_opens_no_number_a_role_did_not_already_read(Role role, HttpStatusCode everyone, HttpStatusCode team)
    {
        var (_, condoId, _) = await NewCondoAsync($"Edifício Período {role}");
        var email = Mail("papel");
        await api.AddMemberAsync(condoId, email, role);
        var member = await api.LoginAsync(email);
        var anonymous = api.Anonymous();

        Assert.Equal(everyone, (await member.GetAsync(LastEight("/tickets/summary"))).StatusCode);
        Assert.Equal(everyone, (await member.GetAsync(LastEight("/finance/statement"))).StatusCode);
        Assert.Equal(team, (await member.GetAsync(LastEight("/tickets/overview"))).StatusCode);
        Assert.Equal(team, (await member.GetAsync(LastEight("/conversations/summary"))).StatusCode);
        foreach (var route in new[] { "/tickets/summary", "/finance/statement", "/tickets/overview", "/conversations/summary" })
            Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync(LastEight(route))).StatusCode);
    }

    [Fact]
    public async Task A_period_counts_nothing_of_another_building()
    {
        var (_, condoId, managerId) = await NewCondoAsync("Edifício Com Dados");
        var (other, _, _) = await NewCondoAsync("Edifício Vizinho");
        var now = api.Clock.GetUtcNow();
        await SeedAsync(condoId,
            Opened(managerId, now.AddDays(-3), "Maintenance", now.AddDays(-2)), Opened(managerId, now.AddDays(-10), "Maintenance"),
            Asked(managerId, now.AddDays(-3), ChatOutcome.Answered, ChatTopic.Booking), Asked(managerId, now.AddDays(-10), ChatOutcome.NoAnswer));

        var tickets = await other.GetFromJsonAsync<JsonElement>(LastEight("/tickets/summary"));
        var overview = await other.GetFromJsonAsync<JsonElement>(LastEight("/tickets/overview"));
        var chat = await other.GetFromJsonAsync<JsonElement>(LastEight("/conversations/summary"));

        Assert.Equal((0, JsonValueKind.Null), (tickets.GetProperty("opened").GetInt32(), tickets.GetProperty("previous").ValueKind));
        Assert.Equal((0, 0, 0, JsonValueKind.Null), (overview.GetProperty("opened").GetInt32(), overview.GetProperty("resolved").GetInt32(), overview.GetProperty("stalled").GetInt32(), overview.GetProperty("previous").ValueKind));
        Assert.Equal((0, 0, JsonValueKind.Null), (chat.GetProperty("messages").GetInt32(), chat.GetProperty("asks").GetInt32(), chat.GetProperty("previous").ValueKind));
    }
}
