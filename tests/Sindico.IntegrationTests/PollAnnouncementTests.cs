using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Sindico.Common.Tenancy;
using Sindico.Conversation.Domain;
using Sindico.Conversation.Infrastructure;
using Sindico.Persistence;
using Sindico.Persistence.Jobs;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.IntegrationTests;

/// <summary>
///     Checks who is told on WhatsApp that a poll opened, when, and how they vote from there.
/// </summary>
[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class PollAnnouncementTests(ApiFixture api) : IDisposable
{
    private const string Back = "\nResponda 0 para ver as opções de novo.";
    private static int _next = Random.Shared.Next(300_000_000, 390_000_000);

    private sealed record Voter(Guid Id, string Phone, string Email);

    private DateOnly LastDay => api.Today.AddDays(4);

    private string Until => $"Votação até {LastDay:dd/MM} às 20:00. O voto é secreto: a equipe vê quem votou, nunca o que você escolheu.";

    public void Dispose()
    {
        api.Interpreter.IsConfigured = false;
        api.Interpreter.Read = _ => null;
    }

    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private async Task<(Guid CondoId, HttpClient Manager, List<Guid> Units)> CondoAsync(string name)
    {
        var email = Mail("sindico");
        var (condoId, _) = await api.RegisterCondoAsync(name, email);
        var manager = await api.LoginAsync(email);
        (await manager.PostAsJsonAsync("/units", new { part = "", numbers = new[] { "101", "102", "103" } })).EnsureSuccessStatusCode();
        return (condoId, manager, [.. (await manager.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray().Select(u => u.GetProperty("id").GetGuid())]);
    }

    private static async Task<Voter> PersonAsync(HttpClient manager, string? kind = null, Guid unit = default)
    {
        var rest = Interlocked.Increment(ref _next).ToString("D9")[1..];
        var email = Mail("morador");
        var added = await manager.PostAsJsonAsync("/members", new { name = "Rita Moradora", email, role = "Resident", phone = $"(51) 9{rest[..4]}-{rest[4..]}" });
        added.EnsureSuccessStatusCode();
        var id = (await added.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("userId").GetGuid();
        if (kind is not null) (await manager.PutAsJsonAsync($"/units/{unit}/residents/{id}", new { kind })).EnsureSuccessStatusCode();
        return new Voter(id, $"5551{rest}", email);
    }

    private async Task<(Guid Id, Guid[] Options)> OpenAsync(HttpClient manager, string question, string explanation = "", bool ownersOnly = false)
    {
        var opened = await manager.PostAsJsonAsync("/building/polls", new
        {
            question, explanation, options = new[] { "Sim", "Não" }, counting = "Unit", ownersOnly, lastDay = LastDay.ToString("yyyy-MM-dd"),
        });
        Assert.Equal(HttpStatusCode.Created, opened.StatusCode);
        var poll = await opened.Content.ReadFromJsonAsync<JsonElement>();
        return (poll.GetProperty("id").GetGuid(), [.. poll.GetProperty("options").EnumerateArray().Select(o => o.GetProperty("id").GetGuid())]);
    }

    /// <summary>
    ///     Delivers one text as Meta would and returns the replies it caused.
    /// </summary>
    private async Task<IReadOnlyList<string>> Say(string from, string text)
    {
        var body = JsonSerializer.Serialize(new
        {
            @object = "whatsapp_business_account",
            entry = new[] { new { changes = new[] { new { field = "messages", value = new
            {
                metadata = new { phone_number_id = CapturingChatSender.PhoneNumberId },
                messages = new[] { new { from, id = $"wamid.{Guid.NewGuid():N}", type = "text", text = new { body = text } } },
            } } } } },
        });
        var request = new HttpRequestMessage(HttpMethod.Post, "/webhooks/meta") { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        request.Headers.Add(MetaSignature.Header, MetaSignature.Of(CapturingChatSender.AppSecret, Encoding.UTF8.GetBytes(body)));
        var before = api.Chat.SentTo(from).Count;
        Assert.Equal(HttpStatusCode.OK, (await api.Anonymous().SendAsync(request)).StatusCode);
        return [.. api.Chat.SentTo(from).Skip(before)];
    }

    private IReadOnlyList<string> TemplatesTo(Voter person) =>
        [.. api.Chat.Templates.Where(t => t.To.EndsWith(person.Phone[^8..], StringComparison.Ordinal)).Select(t => $"{t.Condo}|{t.Title}")];

    private async Task<int> VotedAsync(HttpClient manager, Guid poll) =>
        (await manager.GetFromJsonAsync<JsonElement>("/building/polls")).EnumerateArray().Single(p => p.GetProperty("id").GetGuid() == poll).GetProperty("voted").GetInt32();

    [Fact]
    public async Task Who_wrote_in_the_last_day_is_told_right_away_and_only_who_can_vote()
    {
        var (condoId, manager, units) = await CondoAsync("Edifício Urna");
        var owner = await PersonAsync(manager, "Owner", units[0]);
        var tenant = await PersonAsync(manager, "Tenant", units[1]);
        var host = await PersonAsync(manager, "Operator", units[2]);
        var visitor = await PersonAsync(manager);
        Voter[] everybody = [owner, tenant, host, visitor];
        foreach (var person in everybody) await Say(person.Phone, "Oi");
        IReadOnlyList<string> Told(Voter person) => [.. api.Chat.SentTo(person.Phone).Skip(1)];

        await OpenAsync(manager, "Trocar o piso do hall?", "O orçamento é de R$ 20 mil.", ownersOnly: true);
        await api.JobsDoneAsync(condoId);
        var afterOwners = everybody.Select(p => Told(p).Count).ToArray();
        await OpenAsync(manager, "Pintar a fachada?");
        await api.JobsDoneAsync(condoId);

        Assert.Equal([1, 0, 0, 0], afterOwners);
        Assert.Equal(
            $"Nova enquete do Edifício Urna\n*Trocar o piso do hall?*\nO orçamento é de R$ 20 mil.\n{Until}\n\nPara votar, responda 0 e escolha Enquetes, ou use o site.",
            Told(owner)[0]);
        var second = $"Nova enquete do Edifício Urna\n*Pintar a fachada?*\n{Until}\n\nPara votar, responda 0 e escolha Enquetes, ou use o site.";
        Assert.Equal(second, Told(owner)[1]);
        Assert.Equal([second], Told(tenant));
        Assert.Empty(Told(host));
        Assert.Empty(Told(visitor));
        Assert.All(everybody, person => Assert.Empty(TemplatesTo(person)));
    }

    [Fact]
    public async Task With_the_model_reading_the_messages_the_person_is_told_to_ask_for_the_polls()
    {
        var (condoId, manager, units) = await CondoAsync("Edifício Palavra");
        var person = await PersonAsync(manager, "Owner", units[0]);
        api.Interpreter.IsConfigured = true;
        api.Interpreter.Read = input => new Interpretation(input.Text == "enquetes" ? Intent.Polls : Intent.Greeting, "Other", "", "", false);
        await Say(person.Phone, "Oi");

        await OpenAsync(manager, "Liberar pets?");
        await api.JobsDoneAsync(condoId);
        var told = api.Chat.SentTo(person.Phone)[^1];
        var ballot = Assert.Single(await Say(person.Phone, "enquetes"));

        Assert.Equal($"Nova enquete do Edifício Palavra\n*Liberar pets?*\n{Until}\n\nPara votar, escreva *enquetes* aqui ou use o site.", told);
        Assert.EndsWith("1. Sim\n2. Não\n\nResponda com o número da sua opção.", ballot);
    }

    [Fact]
    public async Task Who_did_not_write_gets_the_template_and_votes_from_the_options_that_open_the_next_conversation()
    {
        var (condoId, manager, units) = await CondoAsync("Edifício Modelo");
        var person = await PersonAsync(manager, "Owner", units[0]);
        var outsider = await PersonAsync(manager);

        var (poll, _) = await OpenAsync(manager, "Trocar o portão?");
        await api.JobsDoneAsync(condoId);
        var nothingYet = api.Chat.SentTo(person.Phone);
        var first = await Say(person.Phone, "Oi");
        var voted = Assert.Single(await Say(person.Phone, "2"));
        var later = Assert.Single(await Say(person.Phone, "Oi"));

        Assert.Empty(nothingYet);
        Assert.Equal(["Edifício Modelo|Enquete: Trocar o portão?"], TemplatesTo(person));
        Assert.Empty(TemplatesTo(outsider));
        Assert.Equal([$"Nova enquete do Edifício Modelo\n\n*Trocar o portão?*\n{Until}\n\n1. Sim\n2. Não\n\nResponda com o número da sua opção.{Back}"], first);
        Assert.StartsWith("Voto registrado: *Não*.", voted);
        Assert.Equal(1, await VotedAsync(manager, poll));
        Assert.StartsWith("Olá, Rita.", later);
        // Being told of a poll is not a question of the person the assistant answered.
        var summary = await manager.GetFromJsonAsync<JsonElement>("/conversations/summary");
        Assert.Equal(1, summary.GetProperty("answered").GetInt32());
    }

    [Fact]
    public async Task Several_polls_that_waited_come_as_the_list_to_choose_from()
    {
        var (condoId, manager, units) = await CondoAsync("Edifício Lista");
        var person = await PersonAsync(manager, "Owner", units[0]);

        await OpenAsync(manager, "Trocar o piso?");
        await OpenAsync(manager, "Pintar a fachada?");
        await api.JobsDoneAsync(condoId);
        var first = Assert.Single(await Say(person.Phone, "Oi"));
        var chosen = Assert.Single(await Say(person.Phone, "2"));

        Assert.StartsWith("Novas enquetes do Edifício Lista\n\nEnquetes abertas:\n1. ", first);
        Assert.Contains("Trocar o piso?", first);
        Assert.Contains("Pintar a fachada?", first);
        Assert.EndsWith("Responda com o número da enquete." + Back, first);
        Assert.EndsWith("1. Sim\n2. Não\n\nResponda com o número da sua opção." + Back, chosen);
    }

    [Fact]
    public async Task A_poll_closed_or_already_answered_before_the_person_writes_is_not_told()
    {
        var (condoId, manager, units) = await CondoAsync("Edifício Tarde");
        var person = await PersonAsync(manager, "Owner", units[0]);
        var (closed, _) = await OpenAsync(manager, "Encerrada?");
        var (answered, options) = await OpenAsync(manager, "Respondida?");
        await api.JobsDoneAsync(condoId);

        (await manager.PutAsync($"/building/polls/{closed}/close", null)).EnsureSuccessStatusCode();
        var site = await api.LoginAsync(person.Email);
        (await site.PutAsJsonAsync($"/building/polls/{answered}/vote", new { optionId = options[0] })).EnsureSuccessStatusCode();
        var first = Assert.Single(await Say(person.Phone, "Oi"));

        Assert.StartsWith("Olá, Rita.", first);
    }

    [Fact]
    public async Task A_refused_message_waits_and_does_not_take_the_place_of_the_step_the_person_is_in()
    {
        var (condoId, manager, units) = await CondoAsync("Edifício Meio");
        var person = await PersonAsync(manager, "Owner", units[0]);
        await Say(person.Phone, "1");
        api.Chat.Refusing[person.Phone] = true;

        await OpenAsync(manager, "Trocar o piso?");
        await api.JobsDoneAsync(condoId);
        api.Chat.Refusing.TryRemove(person.Phone, out _);
        var category = Assert.Single(await Say(person.Phone, "1"));
        var opened = Assert.Single(await Say(person.Phone, "Vazamento na garagem"));

        Assert.Equal(["Edifício Meio|Enquete: Trocar o piso?"], TemplatesTo(person));
        Assert.Equal(
            $"Nova enquete do Edifício Meio\n*Trocar o piso?*\n{Until}\n\nPara votar, responda 0 e escolha Enquetes, ou use o site.\n\nDescreva o chamado em uma mensagem. Responda 0 para cancelar.",
            category);
        Assert.StartsWith("Chamado aberto.", opened);
    }

    [Fact]
    public async Task A_notice_that_waited_comes_before_the_poll_and_the_number_answers_the_poll()
    {
        var (condoId, manager, units) = await CondoAsync("Edifício Juntos");
        var person = await PersonAsync(manager, "Owner", units[0]);
        (await Notices.PublishAsync(manager, "Falta de água", "Quinta de manhã.")).EnsureSuccessStatusCode();
        var (poll, _) = await OpenAsync(manager, "Trocar o piso?");
        await api.JobsDoneAsync(condoId);

        var first = Assert.Single(await Say(person.Phone, "Oi"));
        await Say(person.Phone, "1");

        Assert.StartsWith("📢 *Aviso do Edifício Juntos*\n\n*Assunto:* Falta de água\n\n*Mensagem:*\nQuinta de manhã.\n\n_Para falar com o prédio, responda esta mensagem._\n\nNova enquete do Edifício Juntos\n\n*Trocar o piso?*\n", first);
        Assert.EndsWith("Responda com o número da sua opção." + Back, first);
        Assert.Equal(1, await VotedAsync(manager, poll));
    }

    [Fact]
    public async Task An_announcement_taken_again_after_a_stop_skips_who_was_already_told()
    {
        var (condoId, manager, units) = await CondoAsync("Edifício Retomada");
        var told = await PersonAsync(manager, "Owner", units[0]);
        var toldAway = await PersonAsync(manager, "Owner", units[1]);
        var missing = await PersonAsync(manager, "Owner", units[2]);
        await Say(told.Phone, "Oi");
        await Say(missing.Phone, "Oi");

        await api.Runner.StopAsync(CancellationToken.None);
        try
        {
            await OpenAsync(manager, "Trocar o piso?");
            // A runner told two people and the server stopped before the job was marked as done.
            await using var scope = api.Services.CreateAsyncScope();
            scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var job = await db.Set<QueuedJob>().SingleAsync();
            job.Claim(api.Clock.GetUtcNow() - TimeSpan.FromHours(1), TimeSpan.FromMinutes(15));
            foreach (var person in new[] { told, toldAway }) db.Add(new JobDelivery(job.Id, person.Id.ToString("N"), api.Clock.GetUtcNow()));
            await db.SaveChangesAsync();
        }
        finally
        {
            await api.Runner.StartAsync(CancellationToken.None);
        }

        await api.JobsDoneAsync(condoId);

        Assert.Single(api.Chat.SentTo(told.Phone));
        Assert.Equal(2, api.Chat.SentTo(missing.Phone).Count);
        Assert.Empty(TemplatesTo(toldAway));
        await using var read = api.Services.CreateAsyncScope();
        read.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        Assert.Empty(await read.ServiceProvider.GetRequiredService<AppDbContext>().Set<PendingPoll>().ToListAsync());
    }

    [Fact]
    public async Task A_poll_closed_before_the_announcement_runs_is_told_to_nobody()
    {
        var (condoId, manager, units) = await CondoAsync("Edifício Engano");
        var person = await PersonAsync(manager, "Owner", units[0]);
        await Say(person.Phone, "Oi");

        await api.Runner.StopAsync(CancellationToken.None);
        try
        {
            var (poll, _) = await OpenAsync(manager, "Pergunta errada?");
            (await manager.PutAsync($"/building/polls/{poll}/close", null)).EnsureSuccessStatusCode();
        }
        finally
        {
            await api.Runner.StartAsync(CancellationToken.None);
        }

        await api.JobsDoneAsync(condoId);

        Assert.Single(api.Chat.SentTo(person.Phone));
        Assert.Empty(TemplatesTo(person));
    }
}
