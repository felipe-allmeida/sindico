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
    public async Task A_message_is_still_answered_when_meta_hangs_up_before_the_answer_is_sent()
    {
        var (_, _, phone) = await CondoWithResident("Edifício Pressa");
        var hold = api.Chat.Hold(phone);
        var body = Call(($"wamid.{Guid.NewGuid():N}", phone, "Oi"));
        var request = new HttpRequestMessage(HttpMethod.Post, "/webhooks/meta") { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        request.Headers.Add(MetaSignature.Header, MetaSignature.Of(CapturingChatSender.AppSecret, Encoding.UTF8.GetBytes(body)));
        using var hangUp = new CancellationTokenSource();

        var call = api.Anonymous().SendAsync(request, hangUp.Token);
        try
        {
            await hold.Reached.Task.WaitAsync(TimeSpan.FromSeconds(60));
            await hangUp.CancelAsync();
        }
        finally
        {
            // Always let the answer go on, or the call would stay open until the end of the run.
            hold.Release.TrySetResult();
        }

        // The call itself ends as cancelled or as answered, depending on who is faster: either is fine here.
        await Task.WhenAny(call, Task.Delay(TimeSpan.FromSeconds(30)));

        for (var i = 0; i < 200 && api.Chat.SentTo(phone).Count == 0; i++) await Task.Delay(50);
        Assert.NotEmpty(api.Chat.SentTo(phone));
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
            ["Olá, Rita. Este é o atendimento do Edifício Conversa.\nResponda com um número:\n1. Abrir um chamado\n2. Meus chamados\n3. Avisos\n4. Enquetes"], menu);
        Assert.StartsWith("Sobre o que é o chamado? Responda com um número, ou 0 para voltar:\n1. Manutenção\n2. Cobrança", Assert.Single(categories));
        Assert.Equal(["Descreva o chamado em uma mensagem. Responda 0 para cancelar."], describe);
        Assert.Matches(@"^Chamado aberto\. Protocolo: \*\d+\*\. A equipe responde até \d{2}/\d{2} às \d{2}:\d{2}\.\nResponda 0 para ver as opções de novo\.$", Assert.Single(opened));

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
        Assert.StartsWith("Ainda não consigo ouvir áudio nem ver vídeo.", Assert.Single(photo));
        Assert.StartsWith("Olá, Rita.", Assert.Single(cancelled));
        Assert.Empty((await manager.GetFromJsonAsync<JsonElement>("/tickets")).EnumerateArray());
    }

    [Fact]
    public async Task A_person_reads_only_their_own_requests_and_the_notices_of_their_own_condo()
    {
        var (_, managerA, phoneA) = await CondoWithResident("Edifício A", "Ana Um");
        var (_, managerB, phoneB) = await CondoWithResident("Edifício B", "Bia Dois");
        await Say(phoneA, "Oi");
        var published = await Notices.PublishAsync(managerA, "Falta de água", "Quinta, das 9h às 12h.");
        await Notices.DeliveryAsync(managerA, (await published.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid());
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

    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3, 4, 5];
    private static readonly byte[] Pdf = Encoding.ASCII.GetBytes("%PDF-1.7\nfake document for tests\n%%EOF");

    private static async Task<Guid> Published(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    [Fact]
    public async Task A_notice_carries_files_that_only_the_condo_reads_until_it_is_withdrawn()
    {
        var (_, manager, _) = await CondoWithResident("Edifício Anexos");
        var (_, other, _) = await CondoWithResident("Edifício Vizinho");

        var tooMany = await Notices.PublishAsync(manager, "Muitos", "Texto.", [.. Enumerable.Range(1, 6).Select(i => ($"f{i}.png", Png))]);
        var wrongType = await Notices.PublishAsync(manager, "Planilha", "Texto.", ("contas.xlsx", Encoding.ASCII.GetBytes("PK not allowed")));
        var id = await Published(await Notices.PublishAsync(manager, "Obra na garagem", "Segue a planta.", ("planta.pdf", Pdf), (@"C:\fotos\garagem.png", Png)));
        var listed = (await manager.GetFromJsonAsync<JsonElement>("/building/notices")).EnumerateArray().Single(n => n.GetProperty("id").GetGuid() == id);
        var attachments = listed.GetProperty("attachments").EnumerateArray().ToList();
        var address = $"/building/notices/{id}/attachments/{attachments[1].GetProperty("id").GetGuid()}/file";
        var file = await manager.GetAsync(address);
        var fromOutside = await other.GetAsync(address);
        (await manager.PutAsync($"/building/notices/{id}/withdraw", null)).EnsureSuccessStatusCode();
        var afterWithdrawn = await manager.GetAsync(address);

        Assert.Equal((HttpStatusCode.BadRequest, "building.too_many_files"), (tooMany.StatusCode, (await tooMany.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString()));
        Assert.Equal((HttpStatusCode.BadRequest, "building.file_type_not_allowed"), (wrongType.StatusCode, (await wrongType.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString()));
        Assert.DoesNotContain("Planilha", (await manager.GetStringAsync("/building/notices")));
        Assert.Equal(["planta.pdf", "garagem.png"], attachments.Select(a => a.GetProperty("fileName").GetString()));
        Assert.Equal("image/png", file.Content.Headers.ContentType!.MediaType);
        Assert.Equal(Png, await file.Content.ReadAsByteArrayAsync());
        Assert.Equal(HttpStatusCode.NotFound, fromOutside.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, afterWithdrawn.StatusCode);
    }

    [Fact]
    public async Task A_notice_goes_right_away_in_one_message_with_its_first_file_to_who_wrote_in_the_last_day()
    {
        var (_, manager, phone) = await CondoWithResident("Edifício Envio", "Rita Moradora");
        await Say(phone, "Oi");
        var before = api.Chat.SentTo(phone).Count;

        var id = await Published(await Notices.PublishAsync(manager, "Portão novo", "Instalação na sexta.", ("portao.png", Png), ("manual.pdf", Pdf)));
        var delivery = await Notices.DeliveryAsync(manager, id);
        var sent = api.Chat.SentTo(phone).Skip(before).ToList();
        var asResident = await Say(phone, "0");

        Assert.Equal(["[portao.png image/png] 📢 *Aviso do Edifício Envio*\n\n*Assunto:* Portão novo\n\n*Mensagem:*\nInstalação na sexta.\n\nOs outros arquivos estão no painel: https://sindico.test/app/notices\n\n_Para falar com o prédio, responda esta mensagem._"], sent);
        Assert.Equal((1, 0, 0), (delivery.GetProperty("sent").GetInt32(), delivery.GetProperty("waiting").GetInt32(), delivery.GetProperty("failed").GetInt32()));
        Assert.Equal(1, delivery.GetProperty("noPhone").GetInt32());
        Assert.StartsWith("Olá, Rita.", Assert.Single(asResident));
    }

    [Fact]
    public async Task Who_did_not_write_gets_the_template_and_the_notice_when_they_next_write()
    {
        var (_, manager, phone) = await CondoWithResident("Edifício Espera", "Rita Moradora");
        var title = $"Assembleia {Guid.NewGuid():N}";
        var gone = await Published(await Notices.PublishAsync(manager, "Aviso retirado", "Não vale mais."));
        await Notices.DeliveryAsync(manager, gone);
        (await manager.PutAsync($"/building/notices/{gone}/withdraw", null)).EnsureSuccessStatusCode();

        var delivery = await Notices.DeliveryAsync(manager, await Published(await Notices.PublishAsync(manager, title, "Dia 20, no salão.", ("edital.pdf", Pdf))));
        var nothingYet = api.Chat.SentTo(phone);
        var first = await Say(phone, "Oi");
        var second = await Say(phone, "Oi");

        Assert.Equal((0, 1), (delivery.GetProperty("sent").GetInt32(), delivery.GetProperty("waiting").GetInt32()));
        Assert.Contains(api.Chat.Templates, t => t.Condo == "Edifício Espera" && t.Title == title);
        Assert.Empty(nothingYet);
        Assert.Equal([$"[edital.pdf application/pdf] 📢 *Aviso do Edifício Espera*\n\n*Assunto:* {title}\n\n*Mensagem:*\nDia 20, no salão.\n\n_Para falar com o prédio, responda esta mensagem._", "Responda 0 para ver as opções de novo."], first);
        Assert.StartsWith("Olá, Rita.", Assert.Single(second));
    }

    [Fact]
    public async Task A_resident_sees_neither_how_the_sending_went_nor_who_published()
    {
        var residentEmail = Mail("leitor");
        var (_, manager, _) = await CondoWithResident("Edifício Leitura");
        (await manager.PostAsJsonAsync("/members", new { name = "Leo Leitor", email = residentEmail, role = "Resident" })).EnsureSuccessStatusCode();
        var id = await Published(await Notices.PublishAsync(manager, "Aviso", "Texto."));
        await Notices.DeliveryAsync(manager, id);

        var resident = await api.LoginAsync(residentEmail);
        var seen = (await resident.GetFromJsonAsync<JsonElement>("/building/notices")).EnumerateArray().Single();

        var asTeam = (await manager.GetFromJsonAsync<JsonElement>("/building/notices")).EnumerateArray().Single();

        Assert.Equal(JsonValueKind.Null, seen.GetProperty("delivery").ValueKind);
        Assert.Equal(JsonValueKind.Null, seen.GetProperty("publishedBy").ValueKind);
        Assert.Equal("Dono", asTeam.GetProperty("publishedBy").GetString());
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.GetAsync("/building/notices/reach")).StatusCode);
    }

    [Fact]
    public async Task The_reach_counted_before_matches_the_sending_and_names_nobody()
    {
        var (_, manager, _) = await CondoWithResident("Edifício Alcance", "Rita Moradora");
        (await manager.PostAsJsonAsync("/members", new { name = "Sem Telefone", email = Mail("sem"), role = "Resident" })).EnsureSuccessStatusCode();

        var reach = await manager.GetFromJsonAsync<JsonElement>("/building/notices/reach");
        var delivery = await Notices.DeliveryAsync(manager, await Published(await Notices.PublishAsync(manager, "Aviso", "Texto.")));

        Assert.Equal(["byPhone", "noPhone", "byEmail", "emailOn"], reach.EnumerateObject().Select(p => p.Name));
        // Nobody wrote to the number, so everyone gets the whole notice by e-mail: the two without a phone and the one who gets only the title.
        Assert.Equal((3, true), (reach.GetProperty("byEmail").GetInt32(), reach.GetProperty("emailOn").GetBoolean()));
        Assert.Equal((reach.GetProperty("byEmail").GetInt32(), 0, 0), (delivery.GetProperty("emailed").GetInt32(), delivery.GetProperty("emailFailed").GetInt32(), delivery.GetProperty("missed").GetInt32()));
        Assert.Equal(delivery.GetProperty("sent").GetInt32() + delivery.GetProperty("waiting").GetInt32() + delivery.GetProperty("failed").GetInt32(), reach.GetProperty("byPhone").GetInt32());
        Assert.Equal(delivery.GetProperty("noPhone").GetInt32(), reach.GetProperty("noPhone").GetInt32());
        Assert.Equal((1, 2), (reach.GetProperty("byPhone").GetInt32(), reach.GetProperty("noPhone").GetInt32()));
    }

    private static async Task<string?> CodeOf(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString();

    private int TimesSent(string phone, string title) => api.Chat.SentTo(phone).Count(text => text.Contains(title));

    private static IEnumerable<string?> Titles(JsonElement notices) => notices.EnumerateArray().Select(n => n.GetProperty("title").GetString());

    [Fact]
    public async Task A_scheduled_notice_is_seen_only_by_the_team_until_its_time_and_then_goes_to_who_is_there_at_that_time()
    {
        var residentEmail = Mail("leitor");
        var (condoId, manager, phone) = await CondoWithResident("Edifício Agenda");
        (await manager.PostAsJsonAsync("/members", new { name = "Leo Leitor", email = residentEmail, role = "Resident" })).EnsureSuccessStatusCode();
        var resident = await api.LoginAsync(residentEmail);
        await Say(phone, "Oi");
        var at = api.Clock.GetUtcNow().AddMinutes(2);

        var scheduled = await Notices.ScheduleAsync(manager, "Portão agendado", "Conserto na sexta.", at, ("laudo.pdf", Pdf));
        Assert.Equal(HttpStatusCode.Created, scheduled.StatusCode);
        var created = await scheduled.Content.ReadFromJsonAsync<JsonElement>();
        var id = created.GetProperty("id").GetGuid();
        var file = created.GetProperty("attachments")[0].GetProperty("id").GetGuid();
        // Who receives is counted when the notice goes out: this person arrived after it was written.
        var newcomer = NewPhone();
        (await manager.PostAsJsonAsync("/members", new { name = "Nina Nova", email = Mail("nova"), role = "Resident", phone = newcomer.Typed })).EnsureSuccessStatusCode();
        await api.Runner.RunDueAsync(Sindico.Common.Conversation.NoticeAnnouncement.Kind, CancellationToken.None);

        var residentBefore = await resident.GetFromJsonAsync<JsonElement>("/building/notices?scheduled=true");
        var teamPlain = await manager.GetFromJsonAsync<JsonElement>("/building/notices");
        var teamBefore = Assert.Single((await manager.GetFromJsonAsync<JsonElement>("/building/notices?scheduled=true")).EnumerateArray());
        var assistantBefore = Assert.Single(await Say(phone, "3"));
        var fileForResident = await resident.GetAsync($"/building/notices/{id}/attachments/{file}/file");
        var fileForTeam = await manager.GetAsync($"/building/notices/{id}/attachments/{file}/file");
        var sentBefore = TimesSent(phone, "Portão agendado");

        // The server was stopped at the time of the notice and came back hours later.
        api.Clock.Advance(TimeSpan.FromHours(3));
        await api.JobsDoneAsync(condoId);
        var delivery = await Notices.DeliveryAsync(manager, id);
        var residentAfter = Assert.Single((await resident.GetFromJsonAsync<JsonElement>("/building/notices")).EnumerateArray());
        var sentAfter = TimesSent(phone, "Portão agendado");
        var assistantAfter = (await Say(phone, "3"))[0];

        Assert.False(created.GetProperty("sent").GetBoolean());
        Assert.Equal(new DateTimeOffset(at.Year, at.Month, at.Day, at.Hour, at.Minute, 0, TimeSpan.Zero), created.GetProperty("scheduledFor").GetDateTimeOffset());
        Assert.Empty(residentBefore.EnumerateArray());
        Assert.Empty(teamPlain.EnumerateArray());
        Assert.Equal(("Portão agendado", false, "Dono"), (teamBefore.GetProperty("title").GetString(), teamBefore.GetProperty("sent").GetBoolean(), teamBefore.GetProperty("publishedBy").GetString()));
        Assert.StartsWith("Não há avisos.", assistantBefore);
        Assert.Equal((HttpStatusCode.NotFound, HttpStatusCode.OK), (fileForResident.StatusCode, fileForTeam.StatusCode));
        Assert.Equal(0, sentBefore);
        Assert.Equal(2, delivery.GetProperty("sent").GetInt32() + delivery.GetProperty("waiting").GetInt32() + delivery.GetProperty("failed").GetInt32());
        Assert.Equal(1, sentAfter);
        Assert.True(residentAfter.GetProperty("sent").GetBoolean());
        // The notice is dated by when it went out, not by when it was written or by the time chosen for it.
        Assert.InRange(residentAfter.GetProperty("publishedAt").GetDateTimeOffset(), at.AddHours(2), api.Clock.GetUtcNow());
        Assert.Contains("Portão agendado", assistantAfter);
        Assert.Equal(HttpStatusCode.OK, (await resident.GetAsync($"/building/notices/{id}/attachments/{file}/file")).StatusCode);
    }

    [Fact]
    public async Task A_time_that_passed_or_is_too_far_or_is_not_a_time_is_refused()
    {
        var (_, manager, _) = await CondoWithResident("Edifício Relógio");
        var now = api.Clock.GetUtcNow();
        async Task<(HttpStatusCode, string?)> Try(string? day, string? time)
        {
            using var form = new MultipartFormDataContent { { new StringContent("Aviso"), "title" }, { new StringContent("Texto."), "body" } };
            if (day is not null) form.Add(new StringContent(day), "day");
            if (time is not null) form.Add(new StringContent(time), "time");
            var response = await manager.PostAsync("/building/notices", form);
            return (response.StatusCode, await CodeOf(response));
        }

        var (pastDay, pastTime) = Notices.At(now.AddMinutes(-1));
        var (farDay, farTime) = Notices.At(now.AddYears(1).AddDays(2));

        Assert.Equal((HttpStatusCode.BadRequest, "building.send_time_past"), await Try(pastDay, pastTime));
        Assert.Equal((HttpStatusCode.BadRequest, "building.send_time_too_far"), await Try(farDay, farTime));
        Assert.Equal((HttpStatusCode.BadRequest, "building.send_time_invalid"), await Try(farDay, null));
        Assert.Equal((HttpStatusCode.BadRequest, "building.send_time_invalid"), await Try(null, "08:00"));
        Assert.Equal((HttpStatusCode.BadRequest, "building.send_time_invalid"), await Try("amanhã", "cedo"));
        Assert.Empty((await manager.GetFromJsonAsync<JsonElement>("/building/notices?scheduled=true")).EnumerateArray());
    }

    [Fact]
    public async Task A_waiting_notice_is_edited_or_cancelled_and_neither_after_it_went_out()
    {
        var (condoId, manager, phone) = await CondoWithResident("Edifício Edição");
        await Say(phone, "Oi");
        var now = api.Clock.GetUtcNow();
        var first = await Notices.ScheduleAsync(manager, "Primeiro texto", "Antes.", now.AddMinutes(2), ("antigo.pdf", Pdf), ("fica.pdf", Pdf));
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);
        var firstBody = await first.Content.ReadFromJsonAsync<JsonElement>();
        var edited = firstBody.GetProperty("id").GetGuid();
        var files = firstBody.GetProperty("attachments").EnumerateArray().Select(a => a.GetProperty("id").GetGuid()).ToList();
        var cancelled = await Published(await Notices.ScheduleAsync(manager, "Cancelado", "Nunca sai.", now.AddMinutes(2)));

        var tooMany = await Notices.EditAsync(manager, edited, "x", "x", now.AddMinutes(3), files, [.. Enumerable.Range(0, 4).Select(i => ($"{i}.pdf", Pdf))]);
        var change = await Notices.EditAsync(manager, edited, "Texto corrigido", "Depois.", now.AddMinutes(3), [files[1]], ("novo.pdf", Pdf));
        var changed = await change.Content.ReadFromJsonAsync<JsonElement>();
        var goneFile = await manager.GetAsync($"/building/notices/{edited}/attachments/{files[0]}/file");
        var cancel = await manager.PutAsync($"/building/notices/{cancelled}/cancel", null);
        var cancelTwice = await manager.PutAsync($"/building/notices/{cancelled}/cancel", null);
        var waiting = await manager.GetFromJsonAsync<JsonElement>("/building/notices?scheduled=true");

        api.Clock.Advance(TimeSpan.FromMinutes(4));
        await api.JobsDoneAsync(condoId);
        await Notices.DeliveryAsync(manager, edited);
        var editLate = await Notices.EditAsync(manager, edited, "Tarde", "Demais.", null);
        var cancelLate = await manager.PutAsync($"/building/notices/{edited}/cancel", null);
        var nowLate = await manager.PutAsync($"/building/notices/{edited}/send-now", null);
        var listed = await manager.GetFromJsonAsync<JsonElement>("/building/notices?scheduled=true");

        Assert.Equal((HttpStatusCode.BadRequest, "building.too_many_files"), (tooMany.StatusCode, await CodeOf(tooMany)));
        Assert.Equal(HttpStatusCode.OK, change.StatusCode);
        Assert.Equal(("Texto corrigido", "Depois.", false), (changed.GetProperty("title").GetString(), changed.GetProperty("body").GetString(), changed.GetProperty("sent").GetBoolean()));
        Assert.Equal(["fica.pdf", "novo.pdf"], changed.GetProperty("attachments").EnumerateArray().Select(a => a.GetProperty("fileName").GetString()));
        Assert.Equal(HttpStatusCode.NotFound, goneFile.StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, cancel.StatusCode);
        Assert.Equal((HttpStatusCode.Conflict, "building.notice_withdrawn"), (cancelTwice.StatusCode, await CodeOf(cancelTwice)));
        Assert.Equal(["Texto corrigido"], Titles(waiting));
        Assert.Equal((1, 0, 0), (TimesSent(phone, "Texto corrigido"), TimesSent(phone, "Primeiro texto"), TimesSent(phone, "Cancelado")));
        Assert.Equal((HttpStatusCode.Conflict, "building.notice_already_sent"), (editLate.StatusCode, await CodeOf(editLate)));
        Assert.Equal((HttpStatusCode.Conflict, "building.notice_already_sent"), (cancelLate.StatusCode, await CodeOf(cancelLate)));
        Assert.Equal((HttpStatusCode.Conflict, "building.notice_already_sent"), (nowLate.StatusCode, await CodeOf(nowLate)));
        Assert.Equal(["Texto corrigido"], Titles(listed));
        Assert.True(listed[0].GetProperty("sent").GetBoolean());
    }

    [Fact]
    public async Task A_waiting_notice_sent_now_goes_out_once_and_its_time_no_longer_sends_it()
    {
        var (condoId, manager, phone) = await CondoWithResident("Edifício Agora");
        await Say(phone, "Oi");
        var id = await Published(await Notices.ScheduleAsync(manager, "Sai agora", "Texto.", api.Clock.GetUtcNow().AddMinutes(2)));

        var sendNow = await manager.PutAsync($"/building/notices/{id}/send-now", null);
        await Notices.DeliveryAsync(manager, id);
        var twice = await manager.PutAsync($"/building/notices/{id}/send-now", null);
        api.Clock.Advance(TimeSpan.FromMinutes(3));
        await api.JobsDoneAsync(condoId);

        Assert.Equal(HttpStatusCode.NoContent, sendNow.StatusCode);
        Assert.Equal((HttpStatusCode.Conflict, "building.notice_already_sent"), (twice.StatusCode, await CodeOf(twice)));
        Assert.Equal(1, TimesSent(phone, "Sai agora"));
        Assert.True((await manager.GetFromJsonAsync<JsonElement>("/building/notices")).EnumerateArray().Single().GetProperty("sent").GetBoolean());
    }

    private int NoticeMails(string email) => api.Emails.SentTo(email).Count(m => m.Subject.StartsWith("Aviso do ", StringComparison.Ordinal));

    private static (int Sent, int Waiting, int Failed, int NoPhone, int Emailed, int EmailFailed, int Missed) Counts(JsonElement delivery)
    {
        int Of(string name) => delivery.GetProperty(name).GetInt32();
        return (Of("sent"), Of("waiting"), Of("failed"), Of("noPhone"), Of("emailed"), Of("emailFailed"), Of("missed"));
    }

    /// <summary>
    ///     Registers a condo with the manager, without a phone, and a resident who wrote to the number in the last day.
    /// </summary>
    private async Task<(Guid CondoId, HttpClient Manager, string ManagerEmail, string ResidentEmail, string Phone)> CondoWithTalker(string condo)
    {
        var (managerEmail, residentEmail) = (Mail("sindico"), Mail("fala"));
        var (condoId, _) = await api.RegisterCondoAsync(condo, managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        var phone = NewPhone();
        (await manager.PostAsJsonAsync("/members", new { name = "Rita Moradora", email = residentEmail, role = "Resident", phone = phone.Typed })).EnsureSuccessStatusCode();
        await Say(phone.WhatsApp, "Oi");
        return (condoId, manager, managerEmail, residentEmail, phone.WhatsApp);
    }

    [Fact]
    public async Task Who_did_not_get_the_whole_notice_on_whatsapp_gets_it_by_e_mail_once_and_nobody_else_does()
    {
        var (quietEmail, phonelessEmail, outsiderEmail) = (Mail("quieta"), Mail("semfone"), Mail("fora"));
        var (_, manager, managerEmail, talkerEmail, _) = await CondoWithTalker("Edifício Correio");
        (await manager.PostAsJsonAsync("/members", new { name = "Nina Quieta", email = quietEmail, role = "Resident", phone = NewPhone().Typed })).EnsureSuccessStatusCode();
        (await manager.PostAsJsonAsync("/members", new { name = "Leo Sem Fone", email = phonelessEmail, role = "Resident" })).EnsureSuccessStatusCode();
        var (otherCondo, _) = await api.RegisterCondoAsync("Edifício Vizinho", Mail("vizinho"));
        await api.AddMemberAsync(otherCondo, outsiderEmail, Sindico.Identity.Domain.Role.Resident);

        var reach = await manager.GetFromJsonAsync<JsonElement>("/building/notices/reach");
        var id = await Published(await Notices.PublishAsync(manager, "Portão novo", "Instalação na sexta.", ("planta.pdf", Pdf)));
        var delivery = await Notices.DeliveryAsync(manager, id);
        var mail = api.Emails.SentTo(phonelessEmail).Single(m => m.Subject.StartsWith("Aviso do ", StringComparison.Ordinal));

        Assert.Equal((2, 2, 3, true), (reach.GetProperty("byPhone").GetInt32(), reach.GetProperty("noPhone").GetInt32(), reach.GetProperty("byEmail").GetInt32(), reach.GetProperty("emailOn").GetBoolean()));
        Assert.Equal((1, 1, 0, 2, 3, 0, 0), Counts(delivery));
        // Who got the whole notice on WhatsApp gets no e-mail. Who got only the title, or has no phone, gets one.
        Assert.Equal((0, 1, 1, 1, 0), (NoticeMails(talkerEmail), NoticeMails(quietEmail), NoticeMails(phonelessEmail), NoticeMails(managerEmail), NoticeMails(outsiderEmail)));
        Assert.Equal("Aviso do Edifício Correio: Portão novo", mail.Subject);
        Assert.Equal(string.Join("\n\n", [
            "Portão novo",
            "Instalação na sexta.",
            "Arquivos do aviso, no painel:\n- planta.pdf",
            "Veja os avisos no painel: https://sindico.test/app/notices",
            "Você recebe este e-mail por fazer parte do cadastro do Edifício Correio.",
        ]), mail.Body);
    }

    [Fact]
    public async Task A_text_too_long_for_whatsapp_goes_whole_by_e_mail_also_to_who_got_the_message()
    {
        var (_, manager, managerEmail, talkerEmail, phone) = await CondoWithTalker("Edifício Longo");
        var text = new string('a', 701) + " fim do aviso";

        var delivery = await Notices.DeliveryAsync(manager, await Published(await Notices.PublishAsync(manager, "Regulamento", text)));

        Assert.Equal((1, 0, 0, 1, 2, 0, 0), Counts(delivery));
        Assert.Equal(1, TimesSent(phone, "Regulamento"));
        Assert.DoesNotContain("fim do aviso", api.Chat.SentTo(phone)[^1]);
        Assert.Contains(text, api.Emails.SentTo(talkerEmail).Single(m => m.Subject == "Aviso do Edifício Longo: Regulamento").Body);
        Assert.Equal(1, NoticeMails(managerEmail));
    }

    [Fact]
    public async Task Who_the_channel_refuses_gets_the_e_mail_and_without_e_mail_is_counted_as_not_reached()
    {
        var (_, manager, managerEmail, talkerEmail, phone) = await CondoWithTalker("Edifício Recusa");
        async Task<JsonElement> Send(string title) => await Notices.DeliveryAsync(manager, await Published(await Notices.PublishAsync(manager, title, "Texto.")));
        api.Chat.Refusing[phone] = true;
        api.Chat.RefuseTemplates = true;
        try
        {
            var refused = await Send("Recusado");
            var mailsAfterFirst = (NoticeMails(talkerEmail), NoticeMails(managerEmail));

            api.Emails.Failure = new InvalidOperationException("The provider is down.");
            var failing = await Send("Provedor fora");
            api.Emails.Failure = null;

            api.Emails.IsConfigured = false;
            var reach = await manager.GetFromJsonAsync<JsonElement>("/building/notices/reach");
            var off = await Send("Sem provedor");

            Assert.Equal((0, 0, 1, 1, 2, 0, 0), Counts(refused));
            Assert.Equal((1, 1), mailsAfterFirst);
            Assert.Equal((0, 0, 1, 1, 0, 2, 2), Counts(failing));
            Assert.Equal((1, 1, 0, false), (reach.GetProperty("byPhone").GetInt32(), reach.GetProperty("noPhone").GetInt32(), reach.GetProperty("byEmail").GetInt32(), reach.GetProperty("emailOn").GetBoolean()));
            Assert.Equal((0, 0, 1, 1, 0, 0, 2), Counts(off));
            Assert.Equal((1, 1), (NoticeMails(talkerEmail), NoticeMails(managerEmail)));
        }
        finally
        {
            api.Chat.Refusing.TryRemove(phone, out _);
            api.Chat.RefuseTemplates = false;
            api.Emails.Failure = null;
            api.Emails.IsConfigured = true;
        }
    }

    [Fact]
    public async Task A_resident_lists_the_open_polls_and_votes_by_number_or_by_the_option_for_every_unit_of_theirs()
    {
        var managerEmail = Mail("sindico");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Enquete", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        var phone = NewPhone();
        var added = await manager.PostAsJsonAsync("/members", new { name = "Rita Moradora", email = Mail("morador"), role = "Resident", phone = phone.Typed });
        added.EnsureSuccessStatusCode();
        var rita = (await added.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("userId").GetGuid();
        (await manager.PostAsJsonAsync("/units", new { part = "", numbers = new[] { "101", "102", "103" } })).EnsureSuccessStatusCode();
        var units = (await manager.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray().Select(u => u.GetProperty("id").GetGuid()).ToList();
        foreach (var unit in units.Take(2)) (await manager.PutAsJsonAsync($"/units/{unit}/residents/{rita}", new { kind = "Owner" })).EnsureSuccessStatusCode();
        const string back = "\nResponda 0 para ver as opções de novo.";

        var none = Assert.Single(await Say(phone.WhatsApp, "4"));

        var (soon, late) = (api.Today.AddDays(3), api.Today.AddDays(9));
        async Task<(Guid Id, Guid[] Options)> OpenAsync(string question, string explanation, DateOnly lastDay)
        {
            var response = await manager.PostAsJsonAsync("/building/polls", new
            {
                question, explanation, options = new[] { "Sim", "Não" }, counting = "Unit", lastDay = lastDay.ToString("yyyy-MM-dd"),
            });
            Assert.Equal(HttpStatusCode.Created, response.StatusCode);
            var poll = await response.Content.ReadFromJsonAsync<JsonElement>();
            return (poll.GetProperty("id").GetGuid(), [.. poll.GetProperty("options").EnumerateArray().Select(o => o.GetProperty("id").GetGuid())]);
        }

        var (painting, _) = await OpenAsync("Pintar a fachada?", "", late);
        var (floor, floorOptions) = await OpenAsync("Trocar o piso do hall?", "O orçamento é de R$ 20 mil.", soon);
        // The person is told of both polls in the background; the replies below are counted after that.
        await api.JobsDoneAsync(condoId);
        var listed = Assert.Single(await Say(phone.WhatsApp, "4"));
        var wrong = Assert.Single(await Say(phone.WhatsApp, "7"));
        var ballot = Assert.Single(await Say(phone.WhatsApp, "1"));
        var again = Assert.Single(await Say(phone.WhatsApp, "talvez"));
        var voted = Assert.Single(await Say(phone.WhatsApp, "2"));
        var afterVote = await manager.GetFromJsonAsync<JsonElement>($"/building/polls/{floor}/turnout");

        Assert.Equal("Não há enquete aberta para você votar." + back, none);
        Assert.Equal(
            $"Enquetes abertas:\n1. Trocar o piso do hall? (até {soon:dd/MM})\n2. Pintar a fachada? (até {late:dd/MM})\nResponda com o número da enquete." + back,
            listed);
        Assert.Equal(listed, wrong);
        Assert.Equal(
            $"*Trocar o piso do hall?*\nO orçamento é de R$ 20 mil.\nVotação até {soon:dd/MM} às 20:00. O voto é secreto: a equipe vê quem votou, nunca o que você escolheu.\n\n"
            + "1. Sim\n2. Não\n\nResponda com o número da sua opção." + back,
            ballot);
        Assert.Equal(ballot, again);
        Assert.Equal($"Voto registrado: *Não*. Você pode mudar até {soon:dd/MM} às 20:00." + back, voted);
        // The vote counts for both units of the person, and the team sees who voted, never the choice.
        Assert.Equal(units.Take(2).Order(), afterVote.GetProperty("voted").EnumerateArray().Select(v => v.GetGuid()).Order());
        Assert.DoesNotContain(floorOptions[1].ToString(), afterVote.GetRawText());

        // Back at the list the vote shows, and the option can also be written out to change it.
        var relisted = Assert.Single(await Say(phone.WhatsApp, "4"));
        var mine = Assert.Single(await Say(phone.WhatsApp, "1"));
        var changed = Assert.Single(await Say(phone.WhatsApp, "sim"));
        var site = (await manager.GetFromJsonAsync<JsonElement>("/building/polls")).EnumerateArray().Single(p => p.GetProperty("id").GetGuid() == floor);

        Assert.Contains($"1. Trocar o piso do hall? (até {soon:dd/MM}, você já votou)\n2. Pintar a fachada? (até {late:dd/MM})\n", relisted);
        Assert.EndsWith("\n\nSeu voto agora: *Não*. Responda com outro número para mudar." + back, mine);
        Assert.StartsWith("Voto registrado: *Sim*.", changed);
        Assert.Equal(2, site.GetProperty("voted").GetInt32());

        // With one poll open its options come at once, and a poll closed meanwhile takes no vote.
        (await manager.PutAsync($"/building/polls/{floor}/close", null)).EnsureSuccessStatusCode();
        var only = Assert.Single(await Say(phone.WhatsApp, "4"));
        (await manager.PutAsync($"/building/polls/{painting}/close", null)).EnsureSuccessStatusCode();
        var gone = Assert.Single(await Say(phone.WhatsApp, "1"));
        var menu = Assert.Single(await Say(phone.WhatsApp, "0"));

        Assert.StartsWith($"*Pintar a fachada?*\nVotação até {late:dd/MM} às 20:00.", only);
        Assert.Equal("Esta enquete não está mais aberta." + back, gone);
        Assert.EndsWith("3. Avisos\n4. Enquetes", menu);
        Assert.Equal(0, (await manager.GetFromJsonAsync<JsonElement>("/building/polls")).EnumerateArray()
            .Single(p => p.GetProperty("id").GetGuid() == painting).GetProperty("voted").GetInt32());
    }

    [Fact]
    public async Task Who_has_no_unit_is_not_offered_a_poll_and_a_refused_vote_is_explained()
    {
        var managerEmail = Mail("sindico");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Proprietários", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        var phone = NewPhone();
        var added = await manager.PostAsJsonAsync("/members", new { name = "Rita Moradora", email = Mail("morador"), role = "Resident", phone = phone.Typed });
        added.EnsureSuccessStatusCode();
        var rita = (await added.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("userId").GetGuid();
        (await manager.PostAsJsonAsync("/units", new { part = "", numbers = new[] { "201" } })).EnsureSuccessStatusCode();
        var unit = (await manager.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray().Single().GetProperty("id").GetGuid();
        var opened = await manager.PostAsJsonAsync("/building/polls", new
        {
            question = "Trocar a portaria?", options = new[] { "Sim", "Não" }, ownersOnly = false, lastDay = api.Today.AddDays(5).ToString("yyyy-MM-dd"),
        });
        Assert.Equal(HttpStatusCode.Created, opened.StatusCode);
        // The poll is told to nobody while nobody has a unit.
        await api.JobsDoneAsync(condoId);

        var withoutUnit = Assert.Single(await Say(phone.WhatsApp, "4"));
        (await manager.PutAsJsonAsync($"/units/{unit}/residents/{rita}", new { kind = "Tenant" })).EnsureSuccessStatusCode();
        var first = Assert.Single(await Say(phone.WhatsApp, "4"));
        // 0 while the options are shown goes back to the menu without voting.
        var menu = Assert.Single(await Say(phone.WhatsApp, "0"));
        var ballot = Assert.Single(await Say(phone.WhatsApp, "4"));
        // The link to the unit goes away before the answer: the vote is checked again and refused.
        (await manager.DeleteAsync($"/units/{unit}/residents/{rita}")).EnsureSuccessStatusCode();
        var refused = Assert.Single(await Say(phone.WhatsApp, "1"));

        Assert.StartsWith("Não há enquete aberta para você votar.", withoutUnit);
        Assert.Equal(first, ballot);
        Assert.StartsWith("*Trocar a portaria?*", ballot);
        Assert.EndsWith("3. Avisos\n4. Enquetes", menu);
        Assert.Equal("Não consegui registrar o voto: Esta enquete é respondida por quem tem unidade no prédio.\nResponda 0 para ver as opções de novo.", refused);
    }
}
