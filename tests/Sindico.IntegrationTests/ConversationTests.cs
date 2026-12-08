using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Sindico.Conversation.Infrastructure;

namespace Sindico.IntegrationTests;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class ConversationTests(ApiFixture api)
{
    private static int _next = Random.Shared.Next(10_000_000, 90_000_000);

    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    /// <summary>
    ///     Returns a new Brazilian mobile: as the manager types it, and as WhatsApp reports it, without the ninth digit.
    /// </summary>
    private static (string Typed, string WhatsApp) NewPhone()
    {
        var rest = Interlocked.Increment(ref _next).ToString("D8");
        return ($"(51) 9{rest[..4]}-{rest[4..]}", $"5551{rest}");
    }

    private static string Call(params (string Id, string From, string? Text)[] messages) => JsonSerializer.Serialize(new
    {
        @object = "whatsapp_business_account",
        entry = new[]
        {
            new
            {
                changes = new[]
                {
                    new
                    {
                        field = "messages",
                        value = new
                        {
                            metadata = new { phone_number_id = CapturingChatSender.PhoneNumberId },
                            messages = messages.Select(m => m.Text is null
                                ? (object)new { from = m.From, id = m.Id, type = "image" }
                                : new { from = m.From, id = m.Id, type = "text", text = new { body = m.Text } }),
                        },
                    },
                },
            },
        },
    });

    private Task<HttpResponseMessage> Deliver(string body, string? signature = null)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "/webhooks/meta") { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        request.Headers.Add(MetaSignature.Header, signature ?? MetaSignature.Of(CapturingChatSender.AppSecret, Encoding.UTF8.GetBytes(body)));
        return api.Anonymous().SendAsync(request);
    }

    /// <summary>
    ///     Delivers one text as Meta would and returns the replies it caused.
    /// </summary>
    private async Task<IReadOnlyList<string>> Say(string from, string? text)
    {
        var before = api.Chat.SentTo(from).Count;
        var response = await Deliver(Call(($"wamid.{Guid.NewGuid():N}", from, text)));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return [.. api.Chat.SentTo(from).Skip(before)];
    }

    private async Task<(Guid CondoId, HttpClient Manager, string Phone)> CondoWithResident(string condo, string residentName = "Rita Moradora")
    {
        var managerEmail = Mail("sindico");
        var (condoId, _) = await api.RegisterCondoAsync(condo, managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        var phone = NewPhone();
        (await manager.PostAsJsonAsync("/members", new { name = residentName, email = Mail("morador"), role = "Resident", phone = phone.Typed }))
            .EnsureSuccessStatusCode();
        return (condoId, manager, phone.WhatsApp);
    }

    [Fact]
    public async Task Meta_confirms_the_address_only_with_the_verify_token()
    {
        var client = api.Anonymous();

        var right = await client.GetAsync($"/webhooks/meta?hub.mode=subscribe&hub.verify_token={CapturingChatSender.VerifyToken}&hub.challenge=12345");
        var wrong = await client.GetAsync("/webhooks/meta?hub.mode=subscribe&hub.verify_token=outro&hub.challenge=12345");
        var missing = await client.GetAsync("/webhooks/meta?hub.mode=subscribe&hub.challenge=12345");
        var otherMode = await client.GetAsync($"/webhooks/meta?hub.mode=unsubscribe&hub.verify_token={CapturingChatSender.VerifyToken}&hub.challenge=12345");

        Assert.Equal((HttpStatusCode.OK, "12345"), (right.StatusCode, await right.Content.ReadAsStringAsync()));
        Assert.Equal("text/plain", right.Content.Headers.ContentType!.MediaType);
        Assert.Equal(HttpStatusCode.Forbidden, wrong.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, missing.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, otherMode.StatusCode);
    }

    [Fact]
    public async Task A_call_that_meta_did_not_sign_is_refused_and_answers_nobody()
    {
        var (_, _, phone) = await CondoWithResident("Edifício Assinatura");
        var body = Call(("wamid.unsigned", phone, "Oi"));

        var forged = await Deliver(body, MetaSignature.Of("segredo-errado", Encoding.UTF8.GetBytes(body)));
        var unsigned = await api.Anonymous().PostAsync("/webhooks/meta", new StringContent(body, Encoding.UTF8, "application/json"));
        var tampered = await Deliver(body.Replace("Oi", "1"), MetaSignature.Of(CapturingChatSender.AppSecret, Encoding.UTF8.GetBytes(body)));

        Assert.Equal(HttpStatusCode.Unauthorized, forged.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, unsigned.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, tampered.StatusCode);
        Assert.Empty(api.Chat.SentTo(phone));
    }

    [Fact]
    public async Task A_number_nobody_registered_gets_one_fixed_answer_and_sees_nothing()
    {
        await CondoWithResident("Edifício Fechado");
        var stranger = NewPhone().WhatsApp;

        var first = await Say(stranger, "Oi");
        var second = await Say(stranger, "1");

        Assert.Equal(["Este número não está cadastrado em nenhum prédio. Peça ao síndico do seu prédio para cadastrar o seu celular."], first);
        Assert.Equal(first, second);
    }

    [Fact]
    public async Task A_resident_opens_a_request_by_whatsapp_and_the_team_sees_it_with_the_deadline()
    {
        var (_, manager, phone) = await CondoWithResident("Edifício Conversa");

        var menu = await Say(phone, "Oi");
        var categories = await Say(phone, "1");
        var describe = await Say(phone, "1");
        var opened = await Say(phone, "Vazamento na garagem\nPerto da vaga 12, desde ontem.");

        Assert.Equal(
            ["Olá, Rita. Este é o atendimento do Edifício Conversa.\nResponda com um número:\n1. Abrir um chamado\n2. Meus chamados\n3. Avisos"], menu);
        Assert.StartsWith("Sobre o que é o chamado? Responda com um número, ou 0 para voltar:\n1. Manutenção\n2. Cobrança", Assert.Single(categories));
        Assert.Equal(["Descreva o chamado em uma mensagem. Responda 0 para cancelar."], describe);
        Assert.Matches(@"^Chamado aberto\. A equipe responde até \d{2}/\d{2} às \d{2}:\d{2}\.\nResponda 0 para ver as opções de novo\.$", Assert.Single(opened));

        var tickets = await manager.GetFromJsonAsync<JsonElement>("/tickets");
        var ticket = Assert.Single(tickets.EnumerateArray());
        Assert.Equal(("Vazamento na garagem", "Maintenance", "Open"),
            (ticket.GetProperty("subject").GetString(), ticket.GetProperty("category").GetString(), ticket.GetProperty("status").GetString()));

        var mine = await Say(phone, "2");
        Assert.Matches(@"^Seus últimos chamados:\n\d{2}/\d{2} - Vazamento na garagem \(aguardando a equipe\)\nResponda 0", Assert.Single(mine));
    }

    [Fact]
    public async Task Going_back_cancels_and_a_photo_does_not_open_a_request()
    {
        var (_, manager, phone) = await CondoWithResident("Edifício Volta");

        await Say(phone, "1");
        var wrongCategory = await Say(phone, "9");
        var back = await Say(phone, "0");
        await Say(phone, "1");
        await Say(phone, "6");
        var photo = await Say(phone, null);
        var cancelled = await Say(phone, "0");

        Assert.StartsWith("Sobre o que é o chamado?", Assert.Single(wrongCategory));
        Assert.StartsWith("Olá, Rita.", Assert.Single(back));
        Assert.Equal(2, photo.Count);
        Assert.Equal("Descreva o chamado em uma mensagem. Responda 0 para cancelar.", photo[1]);
        Assert.StartsWith("Olá, Rita.", Assert.Single(cancelled));
        Assert.Empty((await manager.GetFromJsonAsync<JsonElement>("/tickets")).EnumerateArray());
    }

    [Fact]
    public async Task A_person_reads_only_their_own_requests_and_the_notices_of_their_own_condo()
    {
        var (_, managerA, phoneA) = await CondoWithResident("Edifício A", "Ana Um");
        var (_, managerB, phoneB) = await CondoWithResident("Edifício B", "Bia Dois");
        (await managerA.PostAsJsonAsync("/building/notices", new { title = "Falta de água", body = "Quinta, das 9h às 12h." })).EnsureSuccessStatusCode();
        (await managerA.PostAsJsonAsync("/tickets", new { subject = "Chamado do síndico", category = "Other", body = "Interno." })).EnsureSuccessStatusCode();
        await Say(phoneA, "1");
        await Say(phoneA, "6");
        await Say(phoneA, "Portão travando");

        var requestsA = Assert.Single(await Say(phoneA, "2"));
        var requestsB = Assert.Single(await Say(phoneB, "2"));
        var noticesA = Assert.Single(await Say(phoneA, "3"));
        var noticesB = Assert.Single(await Say(phoneB, "3"));

        Assert.Contains("Portão travando", requestsA);
        Assert.DoesNotContain("Chamado do síndico", requestsA);
        Assert.Equal("Você ainda não tem chamados.\nResponda 0 para ver as opções de novo.", requestsB);
        Assert.Matches(@"^Últimos avisos:\n\n\d{2}/\d{2} - Falta de água\nQuinta, das 9h às 12h\.\n\nResponda 0", noticesA);
        Assert.Equal("Não há avisos.\nResponda 0 para ver as opções de novo.", noticesB);
        Assert.Empty((await managerB.GetFromJsonAsync<JsonElement>("/tickets")).EnumerateArray());
    }

    [Fact]
    public async Task A_delivery_that_meta_repeats_is_answered_once()
    {
        var (_, _, phone) = await CondoWithResident("Edifício Repetido");
        var body = Call(("wamid.repetida-" + Guid.NewGuid().ToString("N"), phone, "Oi"));

        var first = await Deliver(body);
        var second = await Deliver(body);

        Assert.Equal((HttpStatusCode.OK, HttpStatusCode.OK), (first.StatusCode, second.StatusCode));
        Assert.Single(api.Chat.SentTo(phone));
    }

    [Fact]
    public async Task One_call_with_messages_of_two_condos_answers_each_inside_its_own()
    {
        var (_, _, phoneA) = await CondoWithResident("Edifício Lote A", "Ana Um");
        var (_, _, phoneB) = await CondoWithResident("Edifício Lote B", "Bia Dois");

        var response = await Deliver(Call(
            ($"wamid.{Guid.NewGuid():N}", phoneA, "Oi"), ($"wamid.{Guid.NewGuid():N}", phoneB, "Oi")));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.StartsWith("Olá, Ana. Este é o atendimento do Edifício Lote A.", Assert.Single(api.Chat.SentTo(phoneA)));
        Assert.StartsWith("Olá, Bia. Este é o atendimento do Edifício Lote B.", Assert.Single(api.Chat.SentTo(phoneB)));
    }

    [Fact]
    public async Task A_phone_registered_in_two_condos_chooses_one_and_can_change()
    {
        var (_, managerA, phone) = await CondoWithResident("Edifício Dois A");
        var managerEmailB = Mail("sindico");
        await api.RegisterCondoAsync("Edifício Dois B", managerEmailB);
        var managerB = await api.LoginAsync(managerEmailB);
        (await managerB.PostAsJsonAsync("/members", new { name = "Rita Moradora", email = Mail("morador"), role = "Counselor", phone = "+" + phone }))
            .EnsureSuccessStatusCode();

        var ask = Assert.Single(await Say(phone, "Oi"));
        var again = Assert.Single(await Say(phone, "5"));
        var chosen = Assert.Single(await Say(phone, "2"));
        await Say(phone, "1");
        await Say(phone, "6");
        await Say(phone, "Luz do corredor queimada");
        var change = Assert.Single(await Say(phone, "9"));
        var other = Assert.Single(await Say(phone, "1"));

        Assert.Equal("O seu número está cadastrado em mais de um prédio. Responda com o número do prédio:\n1. Edifício Dois A\n2. Edifício Dois B", ask);
        Assert.Equal(ask, again);
        Assert.StartsWith("Olá, Rita. Este é o atendimento do Edifício Dois B.", chosen);
        Assert.EndsWith("\n9. Trocar de prédio", chosen);
        Assert.Equal(ask, change);
        Assert.StartsWith("Olá, Rita. Este é o atendimento do Edifício Dois A.", other);
        Assert.Empty((await managerA.GetFromJsonAsync<JsonElement>("/tickets")).EnumerateArray());
        Assert.Single((await managerB.GetFromJsonAsync<JsonElement>("/tickets")).EnumerateArray());
    }

    [Fact]
    public async Task The_manager_registers_changes_and_clears_a_phone()
    {
        var (_, manager, _) = await CondoWithResident("Edifício Cadastro");
        var email = Mail("pessoa");
        var phone = NewPhone();

        var invalid = await manager.PostAsJsonAsync("/members", new { name = "Pessoa", email, role = "Resident", phone = "ramal 12" });
        var added = await manager.PostAsJsonAsync("/members", new { name = "Pessoa", email, role = "Resident", phone = phone.Typed });
        var taken = await manager.PostAsJsonAsync("/members", new { name = "Outra", email = Mail("outra"), role = "Resident", phone = "+" + phone.WhatsApp });
        var untouched = await manager.PostAsJsonAsync("/members", new { name = "Pessoa", email, role = "Counselor" });

        async Task<string?> Listed() => (await manager.GetFromJsonAsync<JsonElement>("/members")).EnumerateArray()
            .Single(m => m.GetProperty("email").GetString() == email).GetProperty("phone").GetString();

        Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);
        Assert.Equal(HttpStatusCode.OK, added.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, taken.StatusCode);
        Assert.Equal(HttpStatusCode.OK, untouched.StatusCode);
        Assert.Equal("55519" + phone.WhatsApp[4..], await Listed());
        Assert.StartsWith("Olá, Pessoa.", Assert.Single(await Say(phone.WhatsApp, "Oi")));

        (await manager.PostAsJsonAsync("/members", new { name = "Pessoa", email, role = "Counselor", phone = "" })).EnsureSuccessStatusCode();

        Assert.Null(await Listed());
        Assert.StartsWith("Este número não está cadastrado", Assert.Single(await Say(phone.WhatsApp, "Oi")));
    }

    [Fact]
    public async Task The_administrator_talks_through_the_simulator_and_nothing_goes_to_meta()
    {
        var (_, manager, phone) = await CondoWithResident("Edifício Simulado");
        var admin = await api.LoginAsync(ApiFixture.AdminEmail);

        var reply = await (await admin.PostAsJsonAsync("/admin/chat", new { phone = "+" + phone, text = "Oi" })).Content.ReadFromJsonAsync<JsonElement>();
        var unknown = await (await admin.PostAsJsonAsync("/admin/chat", new { phone = "não é número", text = "Oi" })).Content.ReadFromJsonAsync<JsonElement>();
        var asManager = await manager.PostAsJsonAsync("/admin/chat", new { phone, text = "Oi" });
        var anonymous = await api.Anonymous().PostAsJsonAsync("/admin/chat", new { phone, text = "Oi" });

        Assert.StartsWith("Olá, Rita. Este é o atendimento do Edifício Simulado.", reply.GetProperty("replies")[0].GetString());
        Assert.StartsWith("Este número não está cadastrado", unknown.GetProperty("replies")[0].GetString());
        Assert.Equal(HttpStatusCode.Forbidden, asManager.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);
        Assert.Empty(api.Chat.SentTo(phone));
    }
}
