using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Common.Tenancy;
using Sindico.Conversation.Domain;
using Sindico.Persistence;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.IntegrationTests;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class ConversationListTests(ApiFixture api)
{
    private static string Mail(string who) => $"{who}-{Guid.NewGuid():N}@exemplo.test";

    private sealed record Building(HttpClient Manager, Guid CondoId, Guid Bruno, Guid Marina, Guid Livia);

    private static async Task<Guid> AddAsync(HttpClient manager, string name, string role = "Resident")
    {
        var response = await manager.PostAsJsonAsync("/members", new { name, email = Mail("pessoa"), role });
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("userId").GetGuid();
    }

    /// <summary>
    ///     Keeps one message of a conversation, written a number of minutes after the clock of the test.
    /// </summary>
    private async Task KeepAsync(Guid condoId, Guid userId, int minute, bool fromPerson, string text, ChatOutcome outcome = ChatOutcome.None, Guid? request = null)
    {
        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        db.Add(new ChatMessage(userId, fromPerson, text, 0, api.Clock.GetUtcNow().AddMinutes(minute), outcome, requestId: request));
        await db.SaveChangesAsync();
    }

    /// <summary>
    ///     Creates a building where Bruno had a request opened and then an answer, Marina found no answer and then
    ///     wrote again, and Lívia booked the hall in two steps.
    /// </summary>
    private async Task<Building> BuildingAsync(string name)
    {
        var email = Mail("dona");
        var (condoId, _) = await api.RegisterCondoAsync(name, email);
        var manager = await api.LoginAsync(email);
        var (bruno, marina, livia) = (await AddAsync(manager, "Bruno Reis"), await AddAsync(manager, "Marina Araújo"), await AddAsync(manager, "Lívia Prado"));

        await KeepAsync(condoId, bruno, 0, true, "O portão da garagem para no meio.", ChatOutcome.RequestOpened);
        await KeepAsync(condoId, bruno, 1, false, "Abri o chamado e avisei a equipe.");
        await KeepAsync(condoId, bruno, 2, true, "Até que horas a piscina fica aberta?", ChatOutcome.Answered);
        await KeepAsync(condoId, bruno, 3, false, "Aos sábados, das 9h às 20h.");

        await KeepAsync(condoId, marina, 10, true, "Posso receber encomenda no domingo?", ChatOutcome.NoAnswer);
        await KeepAsync(condoId, marina, 11, false, "Não encontrei essa informação.");
        await KeepAsync(condoId, marina, 12, true, "Não precisa, obrigada.");

        await KeepAsync(condoId, livia, 5, true, "Quero reservar o salão de festas.");
        await KeepAsync(condoId, livia, 6, false, "Em qual turno: tarde ou noite?");
        await KeepAsync(condoId, livia, 7, true, "Noite", ChatOutcome.Answered);
        await KeepAsync(condoId, livia, 8, false, "Pronto. Pedi o salão para a noite.");
        return new Building(manager, condoId, bruno, marina, livia);
    }

    private static async Task<List<Guid>> PeopleAsync(HttpClient client, string query = "") =>
        [.. (await client.GetFromJsonAsync<JsonElement>($"/conversations{query}")).GetProperty("items").EnumerateArray().Select(c => c.GetProperty("userId").GetGuid())];

    [Fact]
    public async Task The_list_brings_the_last_message_of_the_person_and_the_last_result_the_most_recent_first()
    {
        var b = await BuildingAsync("Edifício da Lista");

        var list = await b.Manager.GetFromJsonAsync<JsonElement>("/conversations");
        var rows = list.GetProperty("items").EnumerateArray()
            .Select(c => (c.GetProperty("userId").GetGuid(), c.GetProperty("lastText").GetString(), c.GetProperty("lastOutcome").GetString(), c.GetProperty("asked").GetInt32()))
            .ToList();

        // Marina wrote last. Her last message ended nothing, so the result is the one of the question before it.
        // Lívia took two messages to book and has one result. Bruno's last result is the answer, not the request.
        Assert.Equal(
            [
                (b.Marina, "Não precisa, obrigada.", "NoAnswer", 2),
                (b.Livia, "Noite", "Answered", 2),
                (b.Bruno, "Até que horas a piscina fica aberta?", "Answered", 2),
            ],
            rows);
        Assert.Equal(1, list.GetProperty("noAnswer").GetInt32());
        var last = (await b.Manager.GetFromJsonAsync<JsonElement>($"/conversations/{b.Marina}")).EnumerateArray().Last();
        Assert.Equal(last.GetProperty("at").GetDateTimeOffset(), list.GetProperty("items")[0].GetProperty("lastAt").GetDateTimeOffset());
    }

    [Fact]
    public async Task A_conversation_that_ended_no_ask_has_no_result_and_a_message_without_text_comes_empty()
    {
        var email = Mail("dona");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício do Áudio", email);
        var manager = await api.LoginAsync(email);
        var caio = await AddAsync(manager, "Caio");
        await KeepAsync(condoId, caio, 0, true, "");

        var row = Assert.Single((await manager.GetFromJsonAsync<JsonElement>("/conversations")).GetProperty("items").EnumerateArray());

        Assert.Equal("", row.GetProperty("lastText").GetString());
        Assert.Equal(JsonValueKind.Null, row.GetProperty("lastOutcome").ValueKind);
    }

    [Fact]
    public async Task Each_filter_leaves_the_conversations_that_have_an_ask_ended_that_way()
    {
        var b = await BuildingAsync("Edifício dos Filtros");

        var noAnswer = await b.Manager.GetFromJsonAsync<JsonElement>("/conversations?outcome=NoAnswer");

        Assert.Equal([b.Marina, b.Livia, b.Bruno], await PeopleAsync(b.Manager));
        Assert.Equal([b.Marina], noAnswer.GetProperty("items").EnumerateArray().Select(c => c.GetProperty("userId").GetGuid()));
        // The request Bruno had opened is not his last result, and the conversation still shows under the filter.
        Assert.Equal([b.Bruno], await PeopleAsync(b.Manager, "?outcome=RequestOpened"));
        // The count beside the filter is of the whole condo, whatever is filtered or searched.
        Assert.Equal(1, noAnswer.GetProperty("noAnswer").GetInt32());
        Assert.Equal(1, (await b.Manager.GetFromJsonAsync<JsonElement>("/conversations?outcome=RequestOpened&q=nada")).GetProperty("noAnswer").GetInt32());
    }

    [Fact]
    public async Task The_list_says_how_many_asks_of_the_month_the_assistant_answered_as_the_summary_counts_them()
    {
        var b = await BuildingAsync("Edifício do Mês");
        // An ask of the month before is left out.
        await KeepAsync(b.CondoId, b.Bruno, -60 * 24 * 40, true, "A academia abre cedo?", ChatOutcome.Answered);
        var first = new DateOnly(api.Today.Year, api.Today.Month, 1);

        var month = (await b.Manager.GetFromJsonAsync<JsonElement>("/conversations?outcome=NoAnswer&q=nada")).GetProperty("month");
        var summary = await b.Manager.GetFromJsonAsync<JsonElement>($"/conversations/summary?from={first:yyyy-MM-dd}&to={api.Today:yyyy-MM-dd}");

        // Four asks ended: Bruno's request and his answer, Marina's question without an answer and Lívia's booking.
        Assert.Equal((4, 2), (month.GetProperty("asks").GetInt32(), month.GetProperty("answered").GetInt32()));
        Assert.Equal((summary.GetProperty("asks").GetInt32(), summary.GetProperty("answered").GetInt32()), (month.GetProperty("asks").GetInt32(), month.GetProperty("answered").GetInt32()));
        Assert.Equal((first.ToString("yyyy-MM-dd"), api.Today.ToString("yyyy-MM-dd")), (month.GetProperty("from").GetString(), month.GetProperty("to").GetString()));
    }

    [Theory]
    [InlineData("Answered")]
    [InlineData("None")]
    [InlineData("noanswer")]
    [InlineData("2")]
    public async Task A_filter_that_is_not_one_of_the_two_is_refused(string outcome)
    {
        var b = await BuildingAsync($"Edifício do Filtro {outcome}");

        var response = await b.Manager.GetAsync($"/conversations?outcome={outcome}");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("chat.unknown_outcome", (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString());
    }

    [Fact]
    public async Task The_search_finds_by_the_name_of_the_person_by_the_unit_and_by_the_text_of_any_message()
    {
        var b = await BuildingAsync("Edifício da Busca");
        (await b.Manager.PostAsJsonAsync("/units", new { block = "A", numbers = new[] { "104", "203" } })).EnsureSuccessStatusCode();
        var units = (await b.Manager.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray().ToDictionary(u => u.GetProperty("number").GetString()!, u => u.GetProperty("id").GetGuid());
        (await b.Manager.PutAsJsonAsync($"/units/{units["104"]}/residents/{b.Bruno}", new { kind = "Owner" })).EnsureSuccessStatusCode();
        (await b.Manager.PutAsJsonAsync($"/units/{units["203"]}/residents/{b.Livia}", new { kind = "Tenant" })).EnsureSuccessStatusCode();

        // The name, whatever the capitals and the accents.
        Assert.Equal([b.Marina], await PeopleAsync(b.Manager, "?q=araujo"));
        Assert.Equal([b.Livia], await PeopleAsync(b.Manager, "?q=LIVIA"));
        // The unit, by the block and the number or by the number alone.
        Assert.Equal([b.Bruno], await PeopleAsync(b.Manager, "?q=a%20104"));
        Assert.Equal([b.Livia], await PeopleAsync(b.Manager, "?q=203"));
        // The text of a message of the person or of the assistant, not only the last one.
        Assert.Equal([b.Bruno], await PeopleAsync(b.Manager, "?q=portao"));
        Assert.Equal([b.Livia], await PeopleAsync(b.Manager, "?q=tarde%20ou%20noite"));
        Assert.Equal([b.Marina], await PeopleAsync(b.Manager, "?q=%20n%C3%A3o%20"));
        // The search and the filter together, and what finds nobody.
        Assert.Equal([b.Bruno], await PeopleAsync(b.Manager, "?outcome=RequestOpened&q=piscina"));
        Assert.Empty(await PeopleAsync(b.Manager, "?outcome=NoAnswer&q=piscina"));
        Assert.Empty(await PeopleAsync(b.Manager, "?q=elevador"));
    }

    [Fact]
    public async Task What_is_typed_is_searched_as_written_and_never_as_a_wildcard()
    {
        var b = await BuildingAsync("Edifício dos Sinais");
        await KeepAsync(b.CondoId, b.Livia, 20, true, "O desconto é de 100% [só hoje] no item_a?");

        Assert.Equal([b.Livia], await PeopleAsync(b.Manager, "?q=100%25"));
        Assert.Equal([b.Livia], await PeopleAsync(b.Manager, "?q=%5Bs%C3%B3"));
        Assert.Equal([b.Livia], await PeopleAsync(b.Manager, "?q=item_a"));
        Assert.Empty(await PeopleAsync(b.Manager, "?q=item%25a"));
        Assert.Empty(await PeopleAsync(b.Manager, "?q=p_scina"));
        Assert.Equal([b.Livia], await PeopleAsync(b.Manager, "?q=%25"));
    }

    [Fact]
    public async Task No_condo_lists_or_finds_a_conversation_of_another()
    {
        var a = await BuildingAsync("Edifício Vizinho A");
        var email = Mail("dona-b");
        var (condoB, _) = await api.RegisterCondoAsync("Edifício Vizinho B", email);
        var other = await api.LoginAsync(email);
        var bia = await AddAsync(other, "Bia Reis");
        await KeepAsync(condoB, bia, 0, true, "A piscina abre no feriado?", ChatOutcome.NoAnswer);

        var list = await other.GetFromJsonAsync<JsonElement>("/conversations");

        Assert.Equal([bia], list.GetProperty("items").EnumerateArray().Select(c => c.GetProperty("userId").GetGuid()));
        Assert.Equal(1, list.GetProperty("noAnswer").GetInt32());
        Assert.Equal([bia], await PeopleAsync(other, "?q=piscina"));
        Assert.Equal([bia], await PeopleAsync(other, "?q=reis"));
        Assert.Empty(await PeopleAsync(other, "?q=bruno"));
        Assert.Empty(await PeopleAsync(other, "?outcome=RequestOpened"));
        Assert.Equal([a.Bruno], await PeopleAsync(a.Manager, "?q=reis"));
    }

    [Fact]
    public async Task A_message_that_opened_a_request_brings_its_number_only_when_the_request_is_of_the_condo()
    {
        var a = await BuildingAsync("Edifício do Protocolo A");
        var email = Mail("dona-b");
        await api.RegisterCondoAsync("Edifício do Protocolo B", email);
        var other = await api.LoginAsync(email);
        async Task<JsonElement> OpenAsync(HttpClient client) =>
            await (await client.PostAsJsonAsync("/tickets", new { subject = "Portão travando", category = "Maintenance", body = "O portão para no meio." })).Content.ReadFromJsonAsync<JsonElement>();
        var (own, foreign) = (await OpenAsync(a.Manager), await OpenAsync(other));
        await KeepAsync(a.CondoId, a.Livia, 30, true, "O portão travou de novo.", ChatOutcome.RequestOpened, own.GetProperty("id").GetGuid());
        await KeepAsync(a.CondoId, a.Livia, 31, true, "E o interfone também.", ChatOutcome.RequestOpened, foreign.GetProperty("id").GetGuid());

        var messages = (await a.Manager.GetFromJsonAsync<JsonElement>($"/conversations/{a.Livia}")).EnumerateArray().ToList();
        var old = (await a.Manager.GetFromJsonAsync<JsonElement>($"/conversations/{a.Bruno}"))[0];

        var (mine, theirs) = (messages[^2], messages[^1]);
        var number = (await a.Manager.GetFromJsonAsync<JsonElement>($"/tickets/{own.GetProperty("id").GetGuid()}")).GetProperty("ticket").GetProperty("number").GetInt64();
        Assert.Equal((own.GetProperty("id").GetGuid(), number), (mine.GetProperty("requestId").GetGuid(), mine.GetProperty("requestNumber").GetInt64()));
        // The request of another condo is never named: the message keeps the result and has no number to show.
        Assert.Equal(("RequestOpened", JsonValueKind.Null), (theirs.GetProperty("outcome").GetString(), theirs.GetProperty("requestNumber").ValueKind));
        // A message kept before the request was recorded on it says it became a request, with nothing to open.
        Assert.Equal(("RequestOpened", JsonValueKind.Null, JsonValueKind.Null), (old.GetProperty("outcome").GetString(), old.GetProperty("requestId").ValueKind, old.GetProperty("requestNumber").ValueKind));
    }

    [Theory]
    [InlineData("DeputyManager", HttpStatusCode.OK)]
    [InlineData("Staff", HttpStatusCode.Forbidden)]
    [InlineData("Counselor", HttpStatusCode.Forbidden)]
    [InlineData("Resident", HttpStatusCode.Forbidden)]
    public async Task Only_the_manager_and_the_deputy_manager_filter_and_search_the_conversations(string role, HttpStatusCode expected)
    {
        var b = await BuildingAsync($"Edifício da Busca por {role}");
        var email = Mail("papel");
        (await b.Manager.PostAsJsonAsync("/members", new { name = "Pessoa do Papel", email, role })).EnsureSuccessStatusCode();
        var member = await api.LoginAsync(email);

        Assert.Equal(expected, (await member.GetAsync("/conversations?outcome=NoAnswer&q=domingo")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await b.Manager.GetAsync("/conversations?outcome=NoAnswer&q=domingo")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonymous().GetAsync("/conversations?q=domingo")).StatusCode);
    }
}
