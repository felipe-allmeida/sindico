using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Sindico.Conversation.Infrastructure;
using Sindico.Identity.Domain;

namespace Sindico.IntegrationTests;

/// <summary>
///     Covers the conversation in free text and the files a person sends, with the model scripted by each test.
/// </summary>
[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class NaturalConversationTests(ApiFixture api) : IDisposable
{
    private static int _next = Random.Shared.Next(100_000_000, 190_000_000);
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 9, 8, 7, 6];
    private static readonly byte[] Pdf = Encoding.ASCII.GetBytes("%PDF-1.7\nfake document for tests\n%%EOF");
    private readonly Dictionary<string, Guid> _condoOf = [];

    public void Dispose()
    {
        api.Interpreter.IsConfigured = false;
        api.Interpreter.Read = _ => null;
    }

    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private static Interpretation Understood(Intent intent, string category = "Other", string subject = "", string question = "", bool emergency = false) =>
        new(intent, category, subject, question, emergency);

    private void Model(Func<InterpreterInput, Interpretation?> read)
    {
        api.Interpreter.IsConfigured = true;
        api.Interpreter.Read = read;
    }

    private async Task<(HttpClient Manager, string Phone)> CondoWithResident(string condo)
    {
        var managerEmail = Mail("sindico");
        var (condoId, _) = await api.RegisterCondoAsync(condo, managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        var rest = Interlocked.Increment(ref _next).ToString("D9")[1..];
        (await manager.PostAsJsonAsync("/members", new { name = "Rita Moradora", email = Mail("morador"), role = "Resident", phone = $"(51) 9{rest[..4]}-{rest[4..]}" }))
            .EnsureSuccessStatusCode();
        _condoOf[$"5551{rest}"] = condoId;
        return (manager, $"5551{rest}");
    }

    /// <summary>
    ///     Delivers one message as Meta would and returns the replies it caused.
    /// </summary>
    private async Task<IReadOnlyList<string>> Send(string from, object content)
    {
        var message = new Dictionary<string, object> { ["from"] = from, ["id"] = $"wamid.{Guid.NewGuid():N}" };
        foreach (var property in content.GetType().GetProperties()) message[property.Name] = property.GetValue(content)!;
        var body = JsonSerializer.Serialize(new
        {
            @object = "whatsapp_business_account",
            entry = new[] { new { changes = new[] { new { field = "messages", value = new { metadata = new { phone_number_id = CapturingChatSender.PhoneNumberId }, messages = new[] { message } } } } } },
        });
        var request = new HttpRequestMessage(HttpMethod.Post, "/webhooks/meta") { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        request.Headers.Add(MetaSignature.Header, MetaSignature.Of(CapturingChatSender.AppSecret, Encoding.UTF8.GetBytes(body)));
        var before = api.Chat.SentTo(from).Count;
        Assert.Equal(HttpStatusCode.OK, (await api.Anonymous().SendAsync(request)).StatusCode);
        // Who is talking opens every answer read by the model; the tests read what comes after it.
        return [.. api.Chat.SentTo(from).Skip(before).Select(reply => reply.StartsWith(Label, StringComparison.Ordinal) ? reply[(reply.IndexOf('\n') + 1)..] : reply)];
    }

    private const string Label = "*Assistente virtual";

    [Fact]
    public async Task Every_answer_read_by_the_model_says_at_the_top_that_the_virtual_assistant_is_talking()
    {
        var (_, phone) = await CondoWithResident("Edifício Franco");
        var (_, other) = await CondoWithResident("Edifício Sem Modelo");
        await Say(other, "Oi");
        Model(_ => Understood(Intent.OpenRequest, "Maintenance", "Lâmpada queimada"));

        await Say(phone, "a lâmpada do corredor queimou");
        await Say(phone, "obrigada");

        var sent = api.Chat.SentTo(phone);
        Assert.Equal(2, sent.Count);
        Assert.StartsWith("*Assistente virtual · Edifício Franco*\nAbri um chamado", sent[0]);
        Assert.StartsWith("*Assistente virtual · Edifício Franco*\n", sent[1]);
        Assert.DoesNotContain(api.Chat.SentTo(other), reply => reply.Contains(Label));
    }

    [Fact]
    public async Task With_the_model_working_a_greeting_gets_an_invitation_and_never_the_numbered_options()
    {
        var (_, phone) = await CondoWithResident("Edifício Livre");
        Model(_ => new Interpretation(Intent.Greeting, "", "", "", false));

        var greeting = Assert.Single(await Say(phone, "oi"));
        Model(_ => new Interpretation(Intent.MyRequests, "", "", "", false));
        var mine = Assert.Single(await Say(phone, "como estão meus chamados?"));

        Assert.StartsWith("Olá, Rita. Sou a assistente do Edifício Livre. Me conte com as suas palavras", greeting);
        Assert.DoesNotContain("1.", greeting);
        Assert.Equal("Você ainda não tem chamados.", mine);
    }

    private static readonly byte[] Scan = [0xFF, 0xD8, 0xFF, 0xE0, 0, 16, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 1, 0, 72, 0, 72, 0, 0];

    /// <summary>
    ///     Sends a document of the building and waits for the reading of its text to end.
    /// </summary>
    private static async Task<JsonElement> Library(HttpClient manager, byte[] file, string name, bool answers = true)
    {
        var form = new MultipartFormDataContent
        {
            { new StringContent("Regimento interno"), "title" }, { new StringContent("Rules"), "category" },
            { new StringContent(answers ? "true" : "false"), "useInAnswers" }, { new ByteArrayContent(file), "file", name },
        };
        var sent = await manager.PostAsync("/building/documents", form);
        sent.EnsureSuccessStatusCode();
        var id = (await sent.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        for (var i = 0; i < 100; i++)
        {
            var listed = (await manager.GetFromJsonAsync<JsonElement>("/building/documents")).EnumerateArray().Single(d => d.GetProperty("id").GetGuid() == id);
            if (listed.GetProperty("reading").GetString() != "Waiting") return listed;
            await Task.Delay(50);
        }

        throw new TimeoutException("The document was not read.");
    }

    [Fact]
    public async Task A_question_is_answered_from_the_documents_marked_for_answers()
    {
        var (manager, phone) = await CondoWithResident("Edifício Biblioteca");
        Model(read => Understood(read.Text == "não" ? Intent.Greeting : Intent.OfferRequest, subject: "Pool hours"));
        api.Knowledge.Answer = (_, documents) =>
            documents.Count == 1 && documents[0].Title == "Regimento interno" && documents[0].Text.Contains("piscina") ? "Das 8h às 22h. (Regimento interno, art. 1)" : null;

        var before = Assert.Single(await Say(phone, "até que horas vai a piscina?"));
        await Say(phone, "não");
        var document = await Library(manager, Scan, "regimento.jpg");
        var after = Assert.Single(await Say(phone, "até que horas vai a piscina?"));
        (await manager.PutAsJsonAsync($"/building/documents/{document.GetProperty("id").GetGuid()}/answers", new { use = false })).EnsureSuccessStatusCode();
        var off = Assert.Single(await Say(phone, "até que horas vai a piscina?"));

        Assert.Equal("Ready", document.GetProperty("reading").GetString());
        Assert.True(document.GetProperty("useInAnswers").GetBoolean());
        Assert.DoesNotContain("Das 8h", before);
        Assert.Equal("Das 8h às 22h. (Regimento interno, art. 1)", after);
        Assert.EndsWith(off, before);
        Assert.StartsWith("Não encontrei essa informação", off);
    }

    [Fact]
    public async Task What_the_team_registered_comes_after_the_documents_and_is_told_apart_from_them()
    {
        var (manager, phone) = await CondoWithResident("Edifício Ordenado");
        Model(_ => Understood(Intent.OfferRequest, subject: "Question"));
        (await manager.PostAsJsonAsync("/building/areas", new { name = "Piscina", hours = "Das 9h às 20h", rules = "" })).EnsureSuccessStatusCode();
        (await manager.PutAsJsonAsync("/building/info/topics/internet", new { title = "Internet e TV", text = "Vivo." })).EnsureSuccessStatusCode();
        await Library(manager, Scan, "regimento.jpg");
        IReadOnlyList<Sindico.Common.Knowledge.KnowledgeText> given = [];
        api.Knowledge.Answer = (_, texts) => { given = texts; return "Das 9h às 20h."; };

        Assert.Equal("Das 9h às 20h.", Assert.Single(await Say(phone, "até que horas vai a piscina?")));

        Assert.Equal(
            [("Regimento interno", false), ("Áreas comuns, cadastro da administração", true), ("Informações do prédio, cadastro da administração", true)],
            given.Select(t => (t.Title, t.FromTeam)));
    }

    [Fact]
    public async Task The_common_areas_the_team_registered_answer_questions_and_follow_their_changes()
    {
        var (manager, phone) = await CondoWithResident("Edifício Lazer");
        Model(_ => Understood(Intent.OfferRequest, subject: "Question"));
        api.Knowledge.Answer = (_, documents) => documents.Count == 1 && documents[0].Title == "Áreas comuns, cadastro da administração" ? documents[0].Text : null;

        var created = await manager.PostAsJsonAsync("/building/areas", new { name = "Coliving", hours = "Todos os dias, das 8h às 22h", capacity = 20, needsBooking = false, rules = "Sem som alto." });
        var id = (await created.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        var answer = Assert.Single(await Say(phone, "que horas fecha o coliving?"));
        var changed = await manager.PutAsJsonAsync($"/building/areas/{id}", new { name = "Coliving", hours = "Das 9h às 21h", needsBooking = true, rules = "" });
        var listed = await manager.GetFromJsonAsync<JsonElement>("/building/areas");
        var nameless = await manager.PostAsJsonAsync("/building/areas", new { name = " ", hours = "" });
        var removed = await manager.PutAsync($"/building/areas/{id}/remove", null);
        var after = Assert.Single(await Say(phone, "que horas fecha o coliving?"));

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        Assert.StartsWith("Coliving\nHorário: Todos os dias, das 8h às 22h\nCapacidade: 20 pessoas\nNão precisa de reserva.\nRegras: Sem som alto.", answer);
        Assert.Equal(HttpStatusCode.OK, changed.StatusCode);
        var area = Assert.Single(listed.EnumerateArray());
        Assert.Equal(("Das 9h às 21h", true, JsonValueKind.Null), (area.GetProperty("hours").GetString(), area.GetProperty("needsBooking").GetBoolean(), area.GetProperty("capacity").ValueKind));
        Assert.Equal(HttpStatusCode.BadRequest, nameless.StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, removed.StatusCode);
        Assert.DoesNotContain("Horário", after);
    }

    [Fact]
    public async Task How_an_area_is_booked_is_kept_and_told_to_who_asks()
    {
        var (manager, phone) = await CondoWithResident("Edifício Reservas");
        Model(_ => Understood(Intent.OfferRequest, subject: "Question"));
        api.Knowledge.Answer = (_, documents) => documents.FirstOrDefault(d => d.Title == "Áreas comuns, cadastro da administração")?.Text;
        object[] shifts = [new { name = "Noite", start = "19:00", end = "23:00" }, new { name = "Tarde", start = "13:00", end = "18:00" }];

        var hall = await manager.PostAsJsonAsync("/building/areas", new { name = "Salão", hours = "", rules = "", booking = new { mode = "Team", period = "Shift", shifts, notes = "Com 3 dias de antecedência." } });
        var hallId = (await hall.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        var court = await manager.PostAsJsonAsync("/building/areas", new { name = "Quadra", hours = "", rules = "", booking = new { mode = "Elsewhere", link = "https://portal.exemplo.test/reservas", notes = "Entre com o seu CPF." } });
        var noShifts = await manager.PostAsJsonAsync("/building/areas", new { name = "Deck", booking = new { mode = "Team", period = "Shift" } });
        var badShift = await manager.PostAsJsonAsync("/building/areas", new { name = "Deck", booking = new { mode = "Team", period = "Shift", shifts = new[] { new { name = "Noite", start = "23:00", end = "19:00" } } } });
        var badMode = await manager.PostAsJsonAsync("/building/areas", new { name = "Deck", booking = new { mode = "Sometimes" } });
        var badPeriod = await manager.PostAsJsonAsync("/building/areas", new { name = "Deck", booking = new { mode = "Team", period = "Week" } });
        var noPlace = await manager.PostAsJsonAsync("/building/areas", new { name = "Deck", booking = new { mode = "Elsewhere" } });
        var listed = (await manager.GetFromJsonAsync<JsonElement>("/building/areas")).EnumerateArray().ToList();
        var answer = Assert.Single(await Say(phone, "como reservo o salão?"));
        var byDay = await manager.PutAsJsonAsync($"/building/areas/{hallId}", new { name = "Salão", booking = new { mode = "Team", period = "Day", shifts = new[] { new { name = "", start = "", end = "" } } } });
        var after = Assert.Single(await Say(phone, "como reservo o salão?"));

        Assert.Equal((HttpStatusCode.Created, HttpStatusCode.Created), (hall.StatusCode, court.StatusCode));
        Assert.All(new[] { noShifts, badShift, badMode, badPeriod, noPlace }, r => Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode));
        var (courtBooking, hallBooking) = (listed[0].GetProperty("booking"), listed[1].GetProperty("booking"));
        Assert.Equal(("Elsewhere", "Day", "https://portal.exemplo.test/reservas", 0), (courtBooking.GetProperty("mode").GetString(), courtBooking.GetProperty("period").GetString(), courtBooking.GetProperty("link").GetString(), courtBooking.GetProperty("shifts").GetArrayLength()));
        Assert.Equal(("Team", "Shift", true), (hallBooking.GetProperty("mode").GetString(), hallBooking.GetProperty("period").GetString(), listed[1].GetProperty("needsBooking").GetBoolean()));
        Assert.Equal([("Tarde", "13:00", "18:00"), ("Noite", "19:00", "23:00")], hallBooking.GetProperty("shifts").EnumerateArray().Select(s => (s.GetProperty("name").GetString()!, s.GetProperty("start").GetString()!, s.GetProperty("end").GetString()!)));
        Assert.StartsWith("Quadra\nPrecisa de reserva, feita fora deste atendimento.\nOnde reservar: https://portal.exemplo.test/reservas\nComo reservar: Entre com o seu CPF.\n\n"
            + "Salão\nPrecisa de reserva com a administração.\nA reserva vale por um turno: Tarde (13:00-18:00), Noite (19:00-23:00)\nA reserva é pedida aqui nesta conversa ou pelo site, em Reservas. A administração confirma cada reserva.\nComo reservar: Com 3 dias de antecedência.", answer);
        Assert.Equal(HttpStatusCode.OK, byDay.StatusCode);
        Assert.Contains("Salão\nPrecisa de reserva com a administração.\nA reserva vale pelo dia inteiro.", after);
        Assert.DoesNotContain("Com 3 dias", after);
    }

    private static MultipartFormDataContent Photos(params (string Name, byte[] Content)[] files)
    {
        var form = new MultipartFormDataContent();
        foreach (var (name, content) in files) form.Add(new ByteArrayContent(content), "files", name);
        return form;
    }

    [Fact]
    public async Task The_photos_of_a_common_area_are_kept_by_the_team_and_sent_to_who_asks_about_it()
    {
        var (manager, phone) = await CondoWithResident("Edifício Fotos");
        var resident = await api.LoginAsync((await manager.GetFromJsonAsync<JsonElement>("/members")).EnumerateArray()
            .First(m => m.GetProperty("role").GetString() == "Resident").GetProperty("email").GetString()!);
        Model(_ => Understood(Intent.OfferRequest, subject: "Question"));
        api.Knowledge.Answer = (question, _) => question.Contains("custa") ? "R$ 350,00 por reserva." : null;
        var id = (await (await manager.PostAsJsonAsync("/building/areas", new { name = "Coliving (térreo)", hours = "", needsBooking = true, rules = "" }))
            .Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();

        var document = await manager.PostAsync($"/building/areas/{id}/photos", Photos(("planta.pdf", Pdf)));
        var empty = await manager.PostAsync($"/building/areas/{id}/photos", Photos());
        var forbidden = await resident.PostAsync($"/building/areas/{id}/photos", Photos(("a.png", Png)));
        var added = await manager.PostAsync($"/building/areas/{id}/photos", Photos((@"C:\fotos\sala.png", Png), ("mesa.jpg", Scan)));
        var tooMany = await manager.PostAsync($"/building/areas/{id}/photos", Photos([.. Enumerable.Range(1, 5).Select(i => ($"f{i}.png", Png))]));
        var photos = (await manager.GetFromJsonAsync<JsonElement>("/building/areas"))[0].GetProperty("photos").EnumerateArray().ToList();
        var file = await resident.GetAsync($"/building/areas/{id}/photos/{photos[1].GetProperty("id").GetGuid()}/file");
        var answered = await Say(phone, "quanto custa o coliving?");
        var asked = await Say(phone, "tem foto do coliving?");
        var general = await Say(phone, "tem foto da piscina?");
        var person = (await manager.GetFromJsonAsync<JsonElement>("/conversations")).GetProperty("items")[0].GetProperty("userId").GetGuid();
        var kept = (await manager.GetFromJsonAsync<JsonElement>($"/conversations/{person}")).EnumerateArray().ToList();
        var sent = kept.Last(m => m.GetProperty("fileName").GetString() == "mesa.jpg");
        var seen = await manager.GetAsync($"/conversations/{person}/messages/{sent.GetProperty("id").GetGuid()}/file");
        var plain = await manager.GetAsync($"/conversations/{person}/messages/{kept[0].GetProperty("id").GetGuid()}/file");
        var hidden = await resident.GetAsync($"/conversations/{person}/messages/{sent.GetProperty("id").GetGuid()}/file");
        var removed = await manager.DeleteAsync($"/building/areas/{id}/photos/{photos[0].GetProperty("id").GetGuid()}");
        var again = await manager.DeleteAsync($"/building/areas/{id}/photos/{photos[0].GetProperty("id").GetGuid()}");
        var after = await Say(phone, "tem foto do coliving?");
        await manager.PutAsync($"/building/areas/{id}/remove", null);
        var gone = await resident.GetAsync($"/building/areas/{id}/photos/{photos[1].GetProperty("id").GetGuid()}/file");

        Assert.Equal((HttpStatusCode.BadRequest, HttpStatusCode.BadRequest, HttpStatusCode.Forbidden, HttpStatusCode.OK, HttpStatusCode.BadRequest),
            (document.StatusCode, empty.StatusCode, forbidden.StatusCode, added.StatusCode, tooMany.StatusCode));
        Assert.Equal(["sala.png", "mesa.jpg"], photos.Select(p => p.GetProperty("fileName").GetString()));
        Assert.Equal(2, (await added.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("photos").GetArrayLength());
        Assert.Equal(("image/jpeg", "nosniff"), (file.Content.Headers.ContentType!.MediaType, file.Headers.GetValues("X-Content-Type-Options").Single()));
        Assert.Equal(Scan, await file.Content.ReadAsByteArrayAsync());
        Assert.Equal(3, answered.Count);
        Assert.StartsWith("R$ 350,00 por reserva.", answered[0]);
        Assert.Equal(["[sala.png image/png] Coliving (térreo)", "[mesa.jpg image/jpeg] Coliving (térreo)"], answered.Skip(1));
        Assert.Equal(["Seguem as fotos cadastradas de Coliving (térreo).", "[sala.png image/png] Coliving (térreo)", "[mesa.jpg image/jpeg] Coliving (térreo)"], asked);
        Assert.StartsWith("Não encontrei essa informação", Assert.Single(general));
        Assert.True(sent.GetProperty("isImage").GetBoolean());
        Assert.Equal((JsonValueKind.Null, false), (kept[0].GetProperty("fileName").ValueKind, kept[0].GetProperty("isImage").GetBoolean()));
        Assert.Equal(Scan, await seen.Content.ReadAsByteArrayAsync());
        Assert.Equal("image/jpeg", seen.Content.Headers.ContentType!.MediaType);
        Assert.Equal((HttpStatusCode.NotFound, HttpStatusCode.Forbidden), (plain.StatusCode, hidden.StatusCode));
        Assert.Equal((HttpStatusCode.NoContent, HttpStatusCode.NotFound, HttpStatusCode.NotFound), (removed.StatusCode, again.StatusCode, gone.StatusCode));
        Assert.Equal(["Seguem as fotos cadastradas de Coliving (térreo).", "[mesa.jpg image/jpeg] Coliving (térreo)"], after);
    }

    [Fact]
    public async Task What_the_team_writes_about_the_building_answers_questions_and_follows_its_changes()
    {
        var (manager, phone) = await CondoWithResident("Edifício Informado");
        var resident = await api.LoginAsync((await manager.GetFromJsonAsync<JsonElement>("/members")).EnumerateArray()
            .First(m => m.GetProperty("role").GetString() == "Resident").GetProperty("email").GetString()!);
        Model(_ => Understood(Intent.OfferRequest, subject: "Question"));
        api.Knowledge.Answer = (_, documents) => documents.FirstOrDefault(d => d.Title == "Informações do prédio, cadastro da administração")?.Text;

        var unknown = await manager.PutAsJsonAsync("/building/info/topics/pool", new { title = "Piscina", text = "Aberta." });
        var forbidden = await resident.PutAsJsonAsync("/building/info/topics/internet", new { title = "Internet e TV", text = "Vivo." });
        var first = await manager.PutAsJsonAsync("/building/info/topics/internet", new { title = "Internet e TV", text = "Vivo e Claro." });
        var again = await manager.PutAsJsonAsync("/building/info/topics/internet", new { title = "Internet e TV", text = "Vivo, Claro e Oi." });
        var own = await manager.PostAsJsonAsync("/building/info", new { title = "Chaveiro", text = "Na esquina, 24h." });
        var ownId = (await own.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        var untitled = await manager.PostAsJsonAsync("/building/info", new { title = " ", text = "Algo." });
        var listed = (await resident.GetFromJsonAsync<JsonElement>("/building/info")).EnumerateArray().ToList();
        var answer = Assert.Single(await Say(phone, "quais operadoras de internet atendem?"));
        var topicAsOwn = await manager.PutAsJsonAsync($"/building/info/{listed[1].GetProperty("id").GetGuid()}", new { title = "Outro", text = "Outro." });
        var changed = await manager.PutAsJsonAsync($"/building/info/{ownId}", new { title = "Chaveiro", text = "Fechou." });
        var cleared = await manager.PutAsJsonAsync("/building/info/topics/internet", new { title = "Internet e TV", text = " " });
        var removed = await manager.PutAsync($"/building/info/{ownId}/remove", null);
        var removedTwice = await manager.PutAsync($"/building/info/{ownId}/remove", null);
        var after = Assert.Single(await Say(phone, "quais operadoras de internet atendem?"));
        var refilled = await manager.PutAsJsonAsync("/building/info/topics/internet", new { title = "Internet e TV", text = "Só Vivo." });

        Assert.Equal((HttpStatusCode.BadRequest, HttpStatusCode.Forbidden, HttpStatusCode.OK, HttpStatusCode.OK, HttpStatusCode.Created, HttpStatusCode.BadRequest),
            (unknown.StatusCode, forbidden.StatusCode, first.StatusCode, again.StatusCode, own.StatusCode, untitled.StatusCode));
        Assert.Equal([("Chaveiro", JsonValueKind.Null), ("Internet e TV", JsonValueKind.String)], listed.Select(i => (i.GetProperty("title").GetString()!, i.GetProperty("topic").ValueKind)));
        Assert.Equal("Vivo, Claro e Oi.", listed[1].GetProperty("text").GetString());
        Assert.StartsWith("Chaveiro\nNa esquina, 24h.\n\nInternet e TV\nVivo, Claro e Oi.", answer);
        Assert.Equal((HttpStatusCode.NotFound, HttpStatusCode.OK, HttpStatusCode.NoContent, HttpStatusCode.NoContent, HttpStatusCode.NotFound, HttpStatusCode.OK),
            (topicAsOwn.StatusCode, changed.StatusCode, cleared.StatusCode, removed.StatusCode, removedTwice.StatusCode, refilled.StatusCode));
        Assert.StartsWith("Não encontrei essa informação", after);
    }

    [Fact]
    public async Task A_second_question_is_answered_even_while_the_offer_for_the_first_waits()
    {
        var (manager, phone) = await CondoWithResident("Edifício Duas Perguntas");
        Model(_ => Understood(Intent.OfferRequest, subject: "Question"));
        api.Knowledge.Answer = (question, _) => question.Contains("estacionamento") ? "Funciona 24h. (Regimento interno)" : null;
        await Library(manager, Scan, "regimento.jpg");

        var offer = Assert.Single(await Say(phone, "que horas fecha o coliving?"));
        var answer = Assert.Single(await Say(phone, "o estacionamento funciona 24h?"));

        Assert.DoesNotContain("Funciona 24h", offer);
        Assert.StartsWith("Funciona 24h. (Regimento interno)", answer);
    }

    [Fact]
    public async Task A_question_the_documents_do_not_answer_gets_the_offer_of_a_request()
    {
        var (manager, phone) = await CondoWithResident("Edifício Sem Resposta");
        Model(_ => Understood(Intent.OfferRequest, subject: "Vaga de visitante"));
        api.Knowledge.Answer = (_, _) => null;
        await Library(manager, Scan, "regimento.jpg");

        var offer = Assert.Single(await Say(phone, "tem vaga para visitante?"));

        Assert.DoesNotContain("documentos do prédio", offer);
        Assert.Contains("chamado", offer);
    }

    [Fact]
    public async Task A_document_that_cannot_be_read_says_so_and_one_not_marked_is_left_alone()
    {
        var (manager, _) = await CondoWithResident("Edifício Ilegível");

        var broken = await Library(manager, Pdf, "convencao.pdf");
        var plain = await Library(manager, Scan, "foto.jpg", answers: false);

        Assert.Equal("Failed", broken.GetProperty("reading").GetString());
        Assert.Equal("NotRead", plain.GetProperty("reading").GetString());
        Assert.False(plain.GetProperty("useInAnswers").GetBoolean());
    }

    private Task<IReadOnlyList<string>> Say(string from, string text) => Send(from, new { type = "text", text = new { body = text } });

    private Task<IReadOnlyList<string>> Photo(string from, string? caption = null) =>
        Send(from, new { type = "image", image = new { id = api.Media.Add(Png), mime_type = "image/png", caption = caption ?? "" } });

    private Task<IReadOnlyList<string>> Document(string from, string name) =>
        Send(from, new { type = "document", document = new { id = api.Media.Add(Pdf), mime_type = "application/pdf", filename = name } });

    private static async Task<JsonElement> OnlyTicket(HttpClient manager)
    {
        var id = (await manager.GetFromJsonAsync<JsonElement>("/tickets")).EnumerateArray().Single().GetProperty("id").GetGuid();
        return await manager.GetFromJsonAsync<JsonElement>($"/tickets/{id}");
    }

    [Fact]
    public async Task A_photo_with_a_few_words_opens_a_request_and_a_file_sent_next_joins_it()
    {
        var (manager, phone) = await CondoWithResident("Edifício Livre");
        Model(_ => Understood(Intent.OpenRequest, "Maintenance", "Portão da garagem travando"));

        var opened = Assert.Single(await Photo(phone, "o portão da garagem tá travando de novo"));
        var joined = Assert.Single(await Document(phone, "laudo.pdf"));
        var details = await OnlyTicket(manager);
        var id = details.GetProperty("ticket").GetProperty("id").GetGuid();
        var attachments = details.GetProperty("attachments").EnumerateArray().ToList();
        var file = await manager.GetAsync($"/tickets/{id}/attachments/{attachments[0].GetProperty("id").GetGuid()}/file");

        Assert.Matches("^Abri um chamado \\(Manutenção\\): \"Portão da garagem travando\"\\. Protocolo: \\*\\d+\\*\\. A equipe responde até \\d{2}/\\d{2} às \\d{2}:\\d{2}\\.\nOs arquivos que você mandou foram junto\\.$", opened);
        Assert.Equal("Juntei o arquivo ao chamado \"Portão da garagem travando\".", joined);
        Assert.Equal(("Portão da garagem travando", "Maintenance"), (details.GetProperty("ticket").GetProperty("subject").GetString(), details.GetProperty("ticket").GetProperty("category").GetString()));
        Assert.Equal("o portão da garagem tá travando de novo", details.GetProperty("messages")[0].GetProperty("body").GetString());
        Assert.Equal(["foto.png", "laudo.pdf"], attachments.Select(a => a.GetProperty("fileName").GetString()));
        Assert.Equal(Png, await file.Content.ReadAsByteArrayAsync());
        Assert.Single(api.Interpreter.Seen, s => s.Text == "o portão da garagem tá travando de novo" && s.HasFile);
    }

    [Fact]
    public async Task What_the_assistant_says_about_a_request_joins_its_conversation_without_answering_it()
    {
        var (manager, phone) = await CondoWithResident("Edifício Automático");
        Model(_ => Understood(Intent.OpenRequest, "Maintenance", "Portão da garagem travando"));
        var opened = Assert.Single(await Photo(phone, "o portão da garagem tá travando de novo"));
        Model(_ => Understood(Intent.AddToRequest));
        var added = Assert.Single(await Say(phone, "agora parou de vez"));
        // Another subject stays in the conversation and out of the request.
        Model(_ => new Interpretation(Intent.MyRequests, "", "", "", false));
        await Say(phone, "como estão meus chamados?");

        var details = await OnlyTicket(manager);
        var messages = details.GetProperty("messages").EnumerateArray().ToList();
        var ticket = details.GetProperty("ticket");
        var line = (await manager.GetFromJsonAsync<JsonElement>("/tickets/search")).GetProperty("items")[0];
        var events = details.GetProperty("events").EnumerateArray().ToList();

        Assert.Equal(["Person", "Assistant", "Person", "Assistant"], messages.Select(m => m.GetProperty("origin").GetString()));
        Assert.Equal(["o portão da garagem tá travando de novo", opened, "agora parou de vez", added], messages.Select(m => m.GetProperty("body").GetString()));
        Assert.All(messages.Where(m => m.GetProperty("origin").GetString() == "Assistant"), m =>
            Assert.Equal((false, JsonValueKind.Null, JsonValueKind.Null), (m.GetProperty("mine").GetBoolean(), m.GetProperty("authorName").ValueKind, m.GetProperty("authorRole").ValueKind)));
        // The assistant is not the team: the deadline keeps running and the request still waits.
        Assert.Equal(("Open", "Running", JsonValueKind.Null), (ticket.GetProperty("status").GetString(), ticket.GetProperty("responseState").GetString(), ticket.GetProperty("firstResponseAt").ValueKind));
        Assert.Equal((false, "agora parou de vez"), (line.GetProperty("lastMessage").GetProperty("fromTeam").GetBoolean(), line.GetProperty("lastMessage").GetProperty("excerpt").GetString()));
        Assert.Equal(("Opened", true, "Rita Moradora"), (events[0].GetProperty("kind").GetString(), events[0].GetProperty("throughAssistant").GetBoolean(), events[0].GetProperty("actorName").GetString()));
        Assert.DoesNotContain(events, e => e.GetProperty("kind").GetString() == "FirstResponse");
        Assert.Equal("Person", details.GetProperty("attachments")[0].GetProperty("origin").GetString());
        Assert.False(details.GetProperty("attachments")[0].GetProperty("mine").GetBoolean());
    }

    [Fact]
    public async Task A_file_of_a_request_is_hidden_from_another_resident()
    {
        var (manager, phone) = await CondoWithResident("Edifício Reservado");
        var neighborEmail = Mail("vizinho");
        (await manager.PostAsJsonAsync("/members", new { name = "Nei Vizinho", email = neighborEmail, role = "Resident" })).EnsureSuccessStatusCode();
        Model(_ => Understood(Intent.OpenRequest, "Neighbors", "Barulho recorrente à noite"));
        await Photo(phone, "barulho toda sexta");
        var details = await OnlyTicket(manager);
        var address = $"/tickets/{details.GetProperty("ticket").GetProperty("id").GetGuid()}/attachments/{details.GetProperty("attachments")[0].GetProperty("id").GetGuid()}/file";

        var neighbor = await api.LoginAsync(neighborEmail);

        Assert.Equal(HttpStatusCode.OK, (await manager.GetAsync(address)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await neighbor.GetAsync(address)).StatusCode);
    }

    [Fact]
    public async Task A_request_missing_a_detail_is_asked_once_and_opened_with_both_messages()
    {
        var (manager, phone) = await CondoWithResident("Edifício Detalhe");
        Model(input => input.Awaiting == Awaiting.Details
            ? Understood(Intent.OpenRequest, "Maintenance", "Vazamento no teto da garagem, vaga 12")
            : Understood(Intent.AskDetails, "Maintenance", question: "Onde é o vazamento?"));

        var asked = Assert.Single(await Say(phone, "tem um vazamento"));
        var opened = Assert.Single(await Say(phone, "no teto da garagem, vaga 12"));
        var details = await OnlyTicket(manager);

        Assert.Equal("Onde é o vazamento?", asked);
        Assert.StartsWith("Abri um chamado (Manutenção): \"Vazamento no teto da garagem, vaga 12\".", opened);
        Assert.Equal("tem um vazamento\nno teto da garagem, vaga 12", details.GetProperty("messages")[0].GetProperty("body").GetString());
        Assert.Contains(api.Interpreter.Seen, s => s.Text == "no teto da garagem, vaga 12" && s.Earlier == "tem um vazamento");
    }

    [Fact]
    public async Task A_question_nobody_can_answer_becomes_a_request_only_when_the_person_asks_for_the_team()
    {
        var (manager, phone) = await CondoWithResident("Edifício Dúvida");
        Model(input => input.Awaiting == Awaiting.Offer && input.Text.Contains("chamado")
            ? Understood(Intent.OpenRequest, "Billing", "Dúvida sobre o valor do condomínio")
            : Understood(Intent.OfferRequest, "Billing", "Dúvida sobre o valor do condomínio"));

        var unanswered = Assert.Single(await Say(phone, "quanto tá o condomínio esse mês?"));
        var again = Assert.Single(await Say(phone, "mas quanto é o condomínio?"));
        var nothingYet = (await manager.GetFromJsonAsync<JsonElement>("/tickets")).GetArrayLength();
        var opened = Assert.Single(await Say(phone, "não era isso, abre um chamado"));
        var ticket = (await OnlyTicket(manager)).GetProperty("ticket");

        Assert.Equal("Não encontrei essa informação no que o prédio cadastrou. Se precisar, me diga que eu abro um chamado para a equipe.", unanswered);
        Assert.Equal(unanswered, again);
        Assert.Equal(0, nothingYet);
        Assert.StartsWith($"Abri um chamado (Cobrança): \"Dúvida sobre o valor do condomínio\". Protocolo: *{ticket.GetProperty("number").GetInt64()}*.", opened);
        Assert.True(ticket.GetProperty("number").GetInt64() > 0);
        var overview = await manager.GetFromJsonAsync<JsonElement>("/tickets/overview");
        Assert.Equal((1, 0, "Billing"), (overview.GetProperty("opened").GetInt32(), overview.GetProperty("stalled").GetInt32(), overview.GetProperty("byCategory")[0].GetProperty("category").GetString()));
        // The question that went on to a request counts as the request; the one before it stays without an answer.
        var summary = await manager.GetFromJsonAsync<JsonElement>("/conversations/summary");
        Assert.Equal((1, 1, 0, 2), (summary.GetProperty("requestsOpened").GetInt32(), summary.GetProperty("noAnswer").GetInt32(), summary.GetProperty("answered").GetInt32(), summary.GetProperty("asks").GetInt32()));
        Assert.Equal("quanto tá o condomínio esse mês?", Assert.Single(summary.GetProperty("unanswered").EnumerateArray()).GetProperty("text").GetString());
        Assert.Equal("mas quanto é o condomínio?\nnão era isso, abre um chamado", (await OnlyTicket(manager)).GetProperty("messages")[0].GetProperty("body").GetString());
    }

    [Fact]
    public async Task The_team_reads_what_a_person_asked_and_what_the_assistant_answered_and_a_resident_does_not()
    {
        var (manager, phone) = await CondoWithResident("Edifício Histórico");
        var neighborEmail = Mail("curioso");
        (await manager.PostAsJsonAsync("/members", new { name = "Caio Curioso", email = neighborEmail, role = "Resident" })).EnsureSuccessStatusCode();
        Model(_ => Understood(Intent.OfferRequest, subject: "Question"));

        var first = Assert.Single(await Say(phone, "tem vaga para visitante?"));
        var second = Assert.Single(await Say(phone, "e bicicletário?"));
        var people = (await manager.GetFromJsonAsync<JsonElement>("/conversations")).GetProperty("items");
        var person = Assert.Single(people.EnumerateArray());
        var address = $"/conversations/{person.GetProperty("userId").GetGuid()}";
        var messages = (await manager.GetFromJsonAsync<JsonElement>(address)).EnumerateArray().ToList();
        var neighbor = await api.LoginAsync(neighborEmail);

        Assert.Equal(2, person.GetProperty("asked").GetInt32());
        // The history keeps each answer without the line that says the virtual assistant is talking.
        Assert.Equal([true, false, true, false], messages.Select(m => m.GetProperty("fromPerson").GetBoolean()));
        Assert.Equal(["tem vaga para visitante?", "e bicicletário?"], messages.Where((_, i) => i % 2 == 0).Select(m => m.GetProperty("text").GetString()));
        Assert.Equal(first, messages[1].GetProperty("text").GetString());
        Assert.Equal(second, messages[3].GetProperty("text").GetString());
        Assert.Equal(HttpStatusCode.Forbidden, (await neighbor.GetAsync("/conversations")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await neighbor.GetAsync(address)).StatusCode);

        var summary = await manager.GetFromJsonAsync<JsonElement>("/conversations/summary");
        Assert.Equal((1, 2, 0, 2), (summary.GetProperty("people").GetInt32(), summary.GetProperty("messages").GetInt32(), summary.GetProperty("answered").GetInt32(), summary.GetProperty("noAnswer").GetInt32()));
        Assert.Equal(["e bicicletário?", "tem vaga para visitante?"], summary.GetProperty("unanswered").EnumerateArray().Select(u => u.GetProperty("text").GetString()));
        Assert.Equal(HttpStatusCode.Forbidden, (await neighbor.GetAsync("/conversations/summary")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await neighbor.GetAsync("/tickets/overview")).StatusCode);
    }

    private async Task<string> Told(string phone, int count)
    {
        for (var i = 0; i < 100; i++)
        {
            if (api.Chat.SentTo(phone).Count >= count) return api.Chat.SentTo(phone)[count - 1];
            await Task.Delay(50);
        }

        throw new TimeoutException("The person was not told.");
    }

    [Fact]
    public async Task Who_opened_a_request_is_told_on_whatsapp_when_the_team_answers_and_resolves_it()
    {
        var (manager, phone) = await CondoWithResident("Edifício Retorno");
        Model(_ => Understood(Intent.OpenRequest, "Maintenance", "Portão travando"));
        await Say(phone, "o portão da garagem tá travando");
        var ticket = (await OnlyTicket(manager)).GetProperty("ticket");
        var (id, number) = (ticket.GetProperty("id").GetGuid(), ticket.GetProperty("number").GetInt64());
        var before = api.Chat.SentTo(phone).Count;

        (await manager.PostAsJsonAsync($"/tickets/{id}/messages", new { body = "O técnico vem amanhã às 9h." })).EnsureSuccessStatusCode();
        var answered = await Told(phone, before + 1);
        // A refused message waits for the person and opens their next conversation.
        api.Chat.Refusing[phone] = true;
        (await manager.PutAsync($"/tickets/{id}/resolve", null)).EnsureSuccessStatusCode();
        await api.JobsDoneAsync(_condoOf[phone]);
        api.Chat.Refusing.TryRemove(phone, out _);
        Model(_ => Understood(Intent.Greeting));
        var next = Assert.Single(await Say(phone, "oi"));
        var history = (await manager.GetFromJsonAsync<JsonElement>($"/conversations/{ticket.GetProperty("openedByUserId").GetGuid()}")).EnumerateArray().Select(m => m.GetProperty("text").GetString()!).ToList();

        Assert.Equal($"A equipe respondeu o seu chamado *{number}* (\"Portão travando\"):\n\nO técnico vem amanhã às 9h.", answered);
        Assert.StartsWith($"O seu chamado *{number}* (\"Portão travando\") foi marcado como resolvido. Se o problema continuar, é só me escrever.", next);
        Assert.Contains(answered, history);
    }

    [Fact]
    public async Task A_resident_books_an_area_and_hears_on_whatsapp_what_the_team_decided()
    {
        var (manager, phone) = await CondoWithResident("Edifício Agenda");
        var resident = await api.LoginAsync((await manager.GetFromJsonAsync<JsonElement>("/members")).EnumerateArray()
            .First(m => m.GetProperty("role").GetString() == "Resident").GetProperty("email").GetString()!);
        Model(_ => Understood(Intent.Greeting));
        await Say(phone, "oi");
        var day = api.Today.AddDays(20);
        var written = day.ToString("dd/MM/yyyy", System.Globalization.CultureInfo.InvariantCulture);
        object[] shifts = [new { name = "Tarde", start = "13:00", end = "18:00" }, new { name = "Noite", start = "19:00", end = "23:00" }];
        async Task<Guid> Area(object body) => (await (await manager.PostAsJsonAsync("/building/areas", body)).Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        var hall = await Area(new { name = "Salão", booking = new { mode = "Team", period = "Shift", shifts } });
        var court = await Area(new { name = "Quadra", booking = new { mode = "Team", period = "Day", needsApproval = false } });
        var pool = await Area(new { name = "Piscina", booking = new { mode = "Elsewhere", link = "https://portal.exemplo.test" } });
        var before = api.Chat.SentTo(phone).Count;

        var asked = await resident.PostAsJsonAsync("/building/reservations", new { areaId = hall, date = day, shift = "noite", note = "Aniversário." });
        var booking = await asked.Content.ReadFromJsonAsync<JsonElement>();
        var id = booking.GetProperty("id").GetGuid();
        var sameSlot = await resident.PostAsJsonAsync("/building/reservations", new { areaId = hall, date = day, shift = "Noite" });
        var otherShift = await manager.PostAsJsonAsync("/building/reservations", new { areaId = hall, date = day, shift = "Tarde" });
        var otherId = (await otherShift.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        var noShift = await resident.PostAsJsonAsync("/building/reservations", new { areaId = hall, date = day });
        var past = await resident.PostAsJsonAsync("/building/reservations", new { areaId = hall, date = day.AddDays(-30), shift = "Noite" });
        var elsewhere = await resident.PostAsJsonAsync("/building/reservations", new { areaId = pool, date = day });
        var noArea = await resident.PostAsJsonAsync("/building/reservations", new { areaId = Guid.NewGuid(), date = day });
        var taken = (await resident.GetFromJsonAsync<JsonElement>($"/building/areas/{hall}/taken")).EnumerateArray().Select(t => (t.GetProperty("date").GetString()!, t.GetProperty("shift").GetString()!)).ToList();
        var mine = (await resident.GetFromJsonAsync<JsonElement>("/building/reservations")).EnumerateArray().ToList();
        var all = (await manager.GetFromJsonAsync<JsonElement>("/building/reservations")).EnumerateArray().ToList();
        var residentConfirms = await resident.PutAsync($"/building/reservations/{id}/confirm", null);
        var residentCancelsOther = await resident.PutAsync($"/building/reservations/{otherId}/cancel", null);

        var confirmed = await manager.PutAsync($"/building/reservations/{id}/confirm", null);
        var toldConfirmed = await Told(phone, before + 1);
        var confirmedTwice = await manager.PutAsync($"/building/reservations/{id}/confirm", null);
        var cancelled = await manager.PutAsJsonAsync($"/building/reservations/{id}/cancel", new { reason = "Obra no salão." });
        var toldCancelled = await Told(phone, before + 2);
        var again = await resident.PostAsJsonAsync("/building/reservations", new { areaId = hall, date = day, shift = "Noite" });
        var againId = (await again.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        var refused = await manager.PutAsJsonAsync($"/building/reservations/{againId}/refuse", new { reason = "" });
        var toldRefused = await Told(phone, before + 3);
        var atOnce = await resident.PostAsJsonAsync("/building/reservations", new { areaId = court, date = day });
        var atOnceBody = await atOnce.Content.ReadFromJsonAsync<JsonElement>();
        var ownCancel = await resident.PutAsync($"/building/reservations/{atOnceBody.GetProperty("id").GetGuid()}/cancel", null);
        var ownRefuse = await manager.PutAsync($"/building/reservations/{otherId}/refuse", null);
        await api.JobsDoneAsync(_condoOf[phone]);

        Assert.Equal(HttpStatusCode.Created, asked.StatusCode);
        Assert.Equal(("Salão", "Noite", "19:00-23:00", "Aniversário.", "Pending", true), (booking.GetProperty("areaName").GetString(), booking.GetProperty("shift").GetString(), booking.GetProperty("shiftHours").GetString(), booking.GetProperty("note").GetString(), booking.GetProperty("status").GetString(), booking.GetProperty("mine").GetBoolean()));
        Assert.Equal((HttpStatusCode.Conflict, HttpStatusCode.Created, HttpStatusCode.BadRequest, HttpStatusCode.BadRequest, HttpStatusCode.BadRequest, HttpStatusCode.NotFound),
            (sameSlot.StatusCode, otherShift.StatusCode, noShift.StatusCode, past.StatusCode, elsewhere.StatusCode, noArea.StatusCode));
        Assert.Equal([(day.ToString("yyyy-MM-dd"), "Tarde"), (day.ToString("yyyy-MM-dd"), "Noite")], taken);
        Assert.Equal(id, Assert.Single(mine).GetProperty("id").GetGuid());
        Assert.Equal([(otherId, true), (id, false)], all.Select(r => (r.GetProperty("id").GetGuid(), r.GetProperty("mine").GetBoolean())));
        Assert.Equal((HttpStatusCode.Forbidden, HttpStatusCode.NotFound), (residentConfirms.StatusCode, residentCancelsOther.StatusCode));
        Assert.Equal((HttpStatusCode.OK, HttpStatusCode.Conflict, HttpStatusCode.OK, HttpStatusCode.Created, HttpStatusCode.OK), (confirmed.StatusCode, confirmedTwice.StatusCode, cancelled.StatusCode, again.StatusCode, refused.StatusCode));
        Assert.Equal($"A sua reserva de *Salão* para {written} (Noite) foi confirmada.", toldConfirmed);
        Assert.Equal($"A sua reserva de *Salão* para {written} (Noite) foi cancelada pela administração.\nMotivo: Obra no salão.", toldCancelled);
        Assert.Equal($"A sua reserva de *Salão* para {written} (Noite) não foi aprovada.", toldRefused);
        Assert.Equal((HttpStatusCode.Created, "Confirmed", "", HttpStatusCode.OK, HttpStatusCode.OK), (atOnce.StatusCode, atOnceBody.GetProperty("status").GetString(), atOnceBody.GetProperty("shift").GetString(), ownCancel.StatusCode, ownRefuse.StatusCode));
        // What a person decides on their own booking is not told back to them.
        Assert.Equal(before + 3, api.Chat.SentTo(phone).Count);
    }

    [Fact]
    public async Task Removing_an_area_cancels_its_bookings_from_today_on_and_tells_each_person_once()
    {
        var (manager, phone) = await CondoWithResident("Edifício Sem Salão");
        var resident = await api.LoginAsync((await manager.GetFromJsonAsync<JsonElement>("/members")).EnumerateArray()
            .First(m => m.GetProperty("role").GetString() == "Resident").GetProperty("email").GetString()!);
        Model(_ => Understood(Intent.Greeting));
        await Say(phone, "oi");
        var day = api.Today.AddDays(12);
        var written = day.ToString("dd/MM/yyyy", System.Globalization.CultureInfo.InvariantCulture);
        async Task<Guid> Id(HttpResponseMessage response) => (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        var hall = await Id(await manager.PostAsJsonAsync("/building/areas", new { name = "Salão", booking = new { mode = "Team", period = "Day", needsApproval = false } }));
        var court = await Id(await manager.PostAsJsonAsync("/building/areas", new { name = "Quadra", booking = new { mode = "Team", period = "Day" } }));
        var inHall = await Id(await resident.PostAsJsonAsync("/building/reservations", new { areaId = hall, date = day }));
        var ownInHall = await Id(await manager.PostAsJsonAsync("/building/reservations", new { areaId = hall, date = day.AddDays(1) }));
        var inCourt = await Id(await resident.PostAsJsonAsync("/building/reservations", new { areaId = court, date = day }));
        var before = api.Chat.SentTo(phone).Count;

        var removed = await manager.PutAsync($"/building/areas/{hall}/remove", null);
        var told = await Told(phone, before + 1);
        await api.JobsDoneAsync(_condoOf[phone]);
        var twice = await manager.PutAsync($"/building/areas/{hall}/remove", null);
        var left = (await manager.GetFromJsonAsync<JsonElement>("/building/reservations")).EnumerateArray()
            .ToDictionary(r => r.GetProperty("id").GetGuid(), r => (r.GetProperty("status").GetString(), r.GetProperty("cause").GetString()));

        Assert.Equal((HttpStatusCode.NoContent, HttpStatusCode.NotFound), (removed.StatusCode, twice.StatusCode));
        Assert.Equal($"A sua reserva de *Salão* para {written} foi cancelada: a área não está mais disponível.", told);
        // One notice for the one booking of the resident in the area; the manager is not told about their own.
        Assert.Equal(before + 1, api.Chat.SentTo(phone).Count);
        Assert.Equal(("Cancelled", "AreaRemoved"), left[inHall]);
        Assert.Equal(("Cancelled", "AreaRemoved"), left[ownInHall]);
        Assert.Equal(("Pending", "None"), left[inCourt]);
    }

    [Theory]
    [InlineData(Role.Resident, HttpStatusCode.Forbidden)]
    [InlineData(Role.Counselor, HttpStatusCode.Forbidden)]
    [InlineData(Role.Staff, HttpStatusCode.NoContent)]
    [InlineData(Role.DeputyManager, HttpStatusCode.NoContent)]
    public async Task Only_the_team_and_the_manager_remove_an_area(Role role, HttpStatusCode expected)
    {
        var managerEmail = Mail("sindico");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Papéis", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        var email = Mail("pessoa");
        await api.AddMemberAsync(condoId, email, role);
        var person = await api.LoginAsync(email, condoId);
        var area = (await (await manager.PostAsJsonAsync("/building/areas", new { name = "Salão" })).Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();

        var removed = await person.PutAsync($"/building/areas/{area}/remove", null);
        var listed = (await manager.GetFromJsonAsync<JsonElement>("/building/areas")).GetArrayLength();

        Assert.Equal(expected, removed.StatusCode);
        Assert.Equal(expected == HttpStatusCode.NoContent ? 0 : 1, listed);
    }

    [Fact]
    public async Task The_hours_of_an_area_day_by_day_tell_how_it_stands_now_and_close_the_other_days_to_bookings()
    {
        var (manager, phone) = await CondoWithResident("Edifício Horário por Dia");
        var culture = System.Globalization.CultureInfo.GetCultureInfo("pt-BR");
        // The day of the week comes from the clock of the building, which other tests move.
        var today = api.Today;
        var next = today.AddDays(1);
        object Day(DateOnly date, string opens = "00:00", string closes = "00:00") => new { day = date.DayOfWeek.ToString(), opens, closes };
        object Hall(object[]? schedule) => new { name = "Salão", hours = "Todos os dias", booking = new { mode = "Team", period = "Day", needsApproval = false }, schedule };
        (string?, string?) Status(JsonElement area) => (area.GetProperty("status").GetProperty("state").GetString(), area.GetProperty("status").GetProperty("at").GetString());
        async Task<JsonElement> Json(HttpResponseMessage response) => await response.Content.ReadFromJsonAsync<JsonElement>();

        var created = await Json(await manager.PostAsJsonAsync("/building/areas", Hall([Day(today)])));
        var hall = created.GetProperty("id").GetGuid();
        (await manager.PostAsJsonAsync("/building/areas", new { name = "Academia", hours = "Das 6h às 23h" })).EnsureSuccessStatusCode();
        (await manager.PostAsJsonAsync("/building/areas", new { name = "Piscina", schedule = new[] { Day(next, "09:00", "22:00") } })).EnsureSuccessStatusCode();
        var listed = (await manager.GetFromJsonAsync<JsonElement>("/building/areas")).EnumerateArray().ToDictionary(a => a.GetProperty("name").GetString()!);
        var onClosedDay = await manager.PostAsJsonAsync("/building/reservations", new { areaId = hall, date = next });
        var closedDay = await Json(onClosedDay);
        var onOpenDay = await manager.PostAsJsonAsync("/building/reservations", new { areaId = hall, date = today.AddDays(7) });

        Model(_ => Understood(Intent.OfferRequest, subject: "Question"));
        api.Knowledge.Answer = (_, documents) => documents.FirstOrDefault(d => d.Title == "Áreas comuns, cadastro da administração")?.Text;
        var told = Assert.Single(await Say(phone, "que dias abre a piscina?"));
        Model(_ => Understood(Intent.AreaDay) with { Area = "Salão", Date = next });
        var asked = Assert.Single(await Say(phone, "o salão está livre amanhã?"));
        Model(_ => Understood(Intent.BookArea) with { Area = "Salão", Date = next });
        var refused = Assert.Single(await Say(phone, "reserva o salão amanhã"));
        var bookings = (await manager.GetFromJsonAsync<JsonElement>("/building/reservations")).GetArrayLength();

        var kept = await Json(await manager.PutAsJsonAsync($"/building/areas/{hall}", Hall(null)));
        var twice = await manager.PutAsJsonAsync($"/building/areas/{hall}", Hall([Day(today), Day(today, "08:00", "12:00")]));
        var badTime = await manager.PutAsJsonAsync($"/building/areas/{hall}", Hall([Day(today, "8h", "12:00")]));
        var cleared = await Json(await manager.PutAsJsonAsync($"/building/areas/{hall}", Hall([])));
        var afterClearing = await manager.PostAsJsonAsync("/building/reservations", new { areaId = hall, date = next });

        Assert.Equal(("Open", "00:00"), Status(created));
        Assert.Equal((today.DayOfWeek.ToString(), "00:00", "00:00"), Assert.Single(created.GetProperty("schedule").EnumerateArray().Select(d => (d.GetProperty("day").GetString(), d.GetProperty("opens").GetString(), d.GetProperty("closes").GetString()))));
        Assert.Equal(("Open", "00:00"), Status(listed["Salão"]));
        // An area whose hours are only a text is not told as open or closed, and keeps the text.
        Assert.Equal(("MissingHours", null), Status(listed["Academia"]));
        Assert.Equal(("Das 6h às 23h", 0), (listed["Academia"].GetProperty("hours").GetString(), listed["Academia"].GetProperty("schedule").GetArrayLength()));
        Assert.Equal(("ClosedToday", null), Status(listed["Piscina"]));
        Assert.Equal((HttpStatusCode.Conflict, "building.reservation_day_closed"), (onClosedDay.StatusCode, closedDay.GetProperty("error_code").GetString()));
        Assert.Equal("A área está fechada nesse dia.", closedDay.GetProperty("title").GetString());
        Assert.Equal(HttpStatusCode.Created, onOpenDay.StatusCode);

        string Name(DayOfWeek day) => culture.DateTimeFormat.GetDayName(day);
        DayOfWeek[] week = [DayOfWeek.Monday, DayOfWeek.Tuesday, DayOfWeek.Wednesday, DayOfWeek.Thursday, DayOfWeek.Friday, DayOfWeek.Saturday, DayOfWeek.Sunday];
        var pool = "Horário: " + string.Join("; ", week.Select(d => d == next.DayOfWeek ? $"{Name(d)}: das 09:00 às 22:00" : $"{Name(d)}: fechada"));
        Assert.Contains($"Academia\nHorário: Das 6h às 23h\n", told);
        Assert.Contains($"Piscina\n{pool}\n", told);
        // The days told one by one are what is said, and the text the area had before is not.
        Assert.DoesNotContain("Todos os dias", told);
        var written = next.ToString("dddd, dd/MM", culture);
        Assert.Equal($"*Salão* não abre em {written}. Que outro dia você quer?", asked);
        Assert.Equal(asked, refused);
        Assert.Equal(1, bookings);

        Assert.Equal(("Open", 1), (Status(kept).Item1, kept.GetProperty("schedule").GetArrayLength()));
        Assert.Equal((HttpStatusCode.BadRequest, "building.area_hours_invalid"), (twice.StatusCode, (await Json(twice)).GetProperty("error_code").GetString()));
        Assert.Equal((HttpStatusCode.BadRequest, "building.area_hours_invalid"), (badTime.StatusCode, (await Json(badTime)).GetProperty("error_code").GetString()));
        Assert.Equal(("MissingHours", 0), (Status(cleared).Item1, cleared.GetProperty("schedule").GetArrayLength()));
        Assert.Equal(HttpStatusCode.Created, afterClearing.StatusCode);
    }

    [Theory]
    [InlineData(Role.Resident, HttpStatusCode.Forbidden)]
    [InlineData(Role.Counselor, HttpStatusCode.Forbidden)]
    [InlineData(Role.Staff, HttpStatusCode.OK)]
    [InlineData(Role.DeputyManager, HttpStatusCode.OK)]
    public async Task Only_the_team_and_the_manager_change_the_hours_of_an_area_and_everyone_sees_them(Role role, HttpStatusCode expected)
    {
        var managerEmail = Mail("sindico");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Papéis do Horário", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        var email = Mail("pessoa");
        await api.AddMemberAsync(condoId, email, role);
        var person = await api.LoginAsync(email, condoId);
        async Task<JsonElement> Json(HttpResponseMessage response) => await response.Content.ReadFromJsonAsync<JsonElement>();
        var monday = new[] { new { day = "Monday", opens = "09:00", closes = "22:00" } };
        var area = (await Json(await manager.PostAsJsonAsync("/building/areas", new { name = "Salão", schedule = monday }))).GetProperty("id").GetGuid();

        var changed = await person.PutAsJsonAsync($"/building/areas/{area}", new { name = "Salão", schedule = new[] { new { day = "Sunday", opens = "10:00", closes = "18:00" } } });
        var seen = Assert.Single((await person.GetFromJsonAsync<JsonElement>("/building/areas")).EnumerateArray());

        Assert.Equal(expected, changed.StatusCode);
        Assert.Equal(expected == HttpStatusCode.OK ? "Sunday" : "Monday", Assert.Single(seen.GetProperty("schedule").EnumerateArray()).GetProperty("day").GetString());
        Assert.Contains(seen.GetProperty("status").GetProperty("state").GetString(), new[] { "Open", "OpensLater", "ClosedToday" });
    }

    [Fact]
    public async Task Closing_an_area_for_a_while_cancels_only_the_bookings_of_those_days_tells_each_person_once_and_reopening_ends_it()
    {
        var (manager, phone) = await CondoWithResident("Edifício em Obra");
        var resident = await api.LoginAsync((await manager.GetFromJsonAsync<JsonElement>("/members")).EnumerateArray()
            .First(m => m.GetProperty("role").GetString() == "Resident").GetProperty("email").GetString()!);
        Model(_ => Understood(Intent.Greeting));
        await Say(phone, "oi");
        var culture = System.Globalization.CultureInfo.GetCultureInfo("pt-BR");
        var today = api.Today;
        string Iso(DateOnly d) => d.ToString("yyyy-MM-dd", culture);
        string Full(DateOnly d) => d.ToString("dd/MM/yyyy", culture);
        async Task<JsonElement> Json(HttpResponseMessage response) => await response.Content.ReadFromJsonAsync<JsonElement>();
        async Task<Guid> Id(HttpResponseMessage response) => (await Json(response)).GetProperty("id").GetGuid();
        object Closure(int first, int last, string? reason, params Guid[] bookings) => new { reason, firstDay = today.AddDays(first), lastDay = today.AddDays(last), bookings };
        (string?, string?) Status(JsonElement area) =>
            (area.GetProperty("status").GetProperty("state").GetString(), area.GetProperty("status").GetProperty("until").GetString());
        var everyDay = Enum.GetNames<DayOfWeek>().Select(day => new { day, opens = "00:00", closes = "00:00" }).ToArray();
        var hall = await Id(await manager.PostAsJsonAsync("/building/areas", new { name = "Salão", booking = new { mode = "Team", period = "Day", needsApproval = false }, schedule = everyDay }));
        var inside = await Id(await resident.PostAsJsonAsync("/building/reservations", new { areaId = hall, date = today.AddDays(5) }));
        var ownInside = await Id(await manager.PostAsJsonAsync("/building/reservations", new { areaId = hall, date = today.AddDays(6) }));
        var outside = await Id(await resident.PostAsJsonAsync("/building/reservations", new { areaId = hall, date = today.AddDays(20) }));
        var before = api.Chat.SentTo(phone).Count;

        var affected = (await manager.GetFromJsonAsync<JsonElement>($"/building/areas/{hall}/closure/bookings?firstDay={Iso(today.AddDays(4))}&lastDay={Iso(today.AddDays(7))}"))
            .EnumerateArray().Select(r => r.GetProperty("id").GetGuid()).ToList();
        // Another booking appeared between seeing the list and confirming: nothing is closed or cancelled.
        var stale = await manager.PutAsJsonAsync($"/building/areas/{hall}/closure", Closure(4, 7, "Pintura", inside));
        var afterStale = Assert.Single((await manager.GetFromJsonAsync<JsonElement>("/building/areas")).EnumerateArray());
        var backwards = await manager.PutAsJsonAsync($"/building/areas/{hall}/closure", Closure(7, 4, null));
        var longReason = await manager.PutAsJsonAsync($"/building/areas/{hall}/closure", Closure(40, 41, new string('a', 81)));
        var closed = await manager.PutAsJsonAsync($"/building/areas/{hall}/closure", Closure(4, 7, " Pintura ", inside, ownInside));
        var closedArea = await Json(closed);
        var told = await Told(phone, before + 1);
        await api.JobsDoneAsync(_condoOf[phone]);
        var left = (await manager.GetFromJsonAsync<JsonElement>("/building/reservations")).EnumerateArray()
            .ToDictionary(r => r.GetProperty("id").GetGuid(), r => (r.GetProperty("status").GetString(), r.GetProperty("cause").GetString()));
        var onClosedDay = await resident.PostAsJsonAsync("/building/reservations", new { areaId = hall, date = today.AddDays(5) });
        var closedDay = await Json(onClosedDay);
        var afterLastDay = await resident.PostAsJsonAsync("/building/reservations", new { areaId = hall, date = today.AddDays(8) });

        Model(_ => Understood(Intent.BookArea) with { Area = "Salão", Date = today.AddDays(6) });
        var refused = Assert.Single(await Say(phone, "reserva o salão nesse dia"));
        Model(_ => Understood(Intent.OfferRequest, subject: "Question"));
        api.Knowledge.Answer = (_, documents) => documents.FirstOrDefault(d => d.Title == "Áreas comuns, cadastro da administração")?.Text;
        var known = Assert.Single(await Say(phone, "o salão está aberto?"));

        // The closure is changed to start today: the area is closed now, and it is still one closure.
        var sent = api.Chat.SentTo(phone).Count;
        var changed = await Json(await manager.PutAsJsonAsync($"/building/areas/{hall}/closure", Closure(0, 7, "Pintura")));
        var listed = Assert.Single((await manager.GetFromJsonAsync<JsonElement>("/building/areas")).EnumerateArray());
        var reopened = await manager.PutAsync($"/building/areas/{hall}/reopen", null);
        var reopenedArea = await Json(reopened);
        var twice = await manager.PutAsync($"/building/areas/{hall}/reopen", null);
        var afterReopening = await resident.PostAsJsonAsync("/building/reservations", new { areaId = hall, date = today.AddDays(5) });
        var stillCancelled = (await manager.GetFromJsonAsync<JsonElement>("/building/reservations")).EnumerateArray()
            .First(r => r.GetProperty("id").GetGuid() == inside).GetProperty("status").GetString();

        Assert.Equal([inside, ownInside], affected);
        Assert.Equal((HttpStatusCode.Conflict, "building.closure_bookings_changed"), (stale.StatusCode, (await Json(stale)).GetProperty("error_code").GetString()));
        Assert.Equal(JsonValueKind.Null, afterStale.GetProperty("closure").ValueKind);
        Assert.Equal((HttpStatusCode.BadRequest, "building.closure_days_invalid"), (backwards.StatusCode, (await Json(backwards)).GetProperty("error_code").GetString()));
        Assert.Equal((HttpStatusCode.BadRequest, "building.closure_reason_too_long"), (longReason.StatusCode, (await Json(longReason)).GetProperty("error_code").GetString()));

        Assert.Equal(HttpStatusCode.OK, closed.StatusCode);
        Assert.Equal((Iso(today.AddDays(4)), Iso(today.AddDays(7)), "Pintura"),
            (closedArea.GetProperty("closure").GetProperty("firstDay").GetString(), closedArea.GetProperty("closure").GetProperty("lastDay").GetString(), closedArea.GetProperty("closure").GetProperty("reason").GetString()));
        // The closure is still to come, so today the hours are what says how the area stands.
        Assert.Equal(("Open", null), Status(closedArea));
        Assert.Equal($"A sua reserva de *Salão* para {Full(today.AddDays(5))} foi cancelada: a área vai estar fechada nesse dia.\nMotivo: Pintura", told);
        // One notice for the one booking of the resident on those days; the manager is not told about their own.
        Assert.Equal(before + 1, sent - 2);
        Assert.Equal(("Cancelled", "AreaClosed"), left[inside]);
        Assert.Equal(("Cancelled", "AreaClosed"), left[ownInside]);
        Assert.Equal(("Confirmed", "None"), left[outside]);
        Assert.Equal((HttpStatusCode.Conflict, "building.reservation_day_closed"), (onClosedDay.StatusCode, closedDay.GetProperty("error_code").GetString()));
        Assert.Equal(HttpStatusCode.Created, afterLastDay.StatusCode);
        Assert.Equal($"*Salão* está fechada até {today.AddDays(7).ToString("dd/MM", culture)}. Que outro dia você quer?", refused);
        Assert.Contains($"Fechada de {Full(today.AddDays(4))} a {Full(today.AddDays(7))}; ninguém reserva nesses dias.\nMotivo do fechamento: Pintura\n", known);

        Assert.Equal(("ClosedUntil", Iso(today.AddDays(7))), Status(changed));
        Assert.Equal(("ClosedUntil", Iso(today.AddDays(7))), Status(listed));
        Assert.Equal(Iso(today), listed.GetProperty("closure").GetProperty("firstDay").GetString());
        Assert.Equal((HttpStatusCode.OK, HttpStatusCode.NotFound), (reopened.StatusCode, twice.StatusCode));
        Assert.Equal("building.closure_not_found", (await Json(twice)).GetProperty("error_code").GetString());
        Assert.Equal(JsonValueKind.Null, reopenedArea.GetProperty("closure").ValueKind);
        Assert.Equal(("Open", null), Status(reopenedArea));
        Assert.Equal(HttpStatusCode.Created, afterReopening.StatusCode);
        // What the closure cancelled stays cancelled, and reopening tells nobody.
        Assert.Equal("Cancelled", stillCancelled);
        Assert.Equal(sent, api.Chat.SentTo(phone).Count);
    }

    [Theory]
    [InlineData(Role.Resident, HttpStatusCode.Forbidden)]
    [InlineData(Role.Counselor, HttpStatusCode.Forbidden)]
    [InlineData(Role.Staff, HttpStatusCode.OK)]
    [InlineData(Role.DeputyManager, HttpStatusCode.OK)]
    public async Task Only_the_team_and_the_manager_close_and_reopen_an_area_and_everyone_sees_it_closed(Role role, HttpStatusCode expected)
    {
        var managerEmail = Mail("sindico");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Papéis do Fechamento", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        var email = Mail("pessoa");
        await api.AddMemberAsync(condoId, email, role);
        var person = await api.LoginAsync(email, condoId);
        var today = api.Today;
        var body = new { reason = "Limpeza", firstDay = today, lastDay = today.AddDays(2), bookings = Array.Empty<Guid>() };
        var everyDay = Enum.GetNames<DayOfWeek>().Select(day => new { day, opens = "00:00", closes = "00:00" }).ToArray();
        async Task<Guid> Area(string name) =>
            (await (await manager.PostAsJsonAsync("/building/areas", new { name, schedule = everyDay })).Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        var (free, shut) = (await Area("Quadra"), await Area("Salão"));
        (await manager.PutAsJsonAsync($"/building/areas/{shut}/closure", body)).EnsureSuccessStatusCode();

        var seen = await person.GetAsync($"/building/areas/{free}/closure/bookings?firstDay={today:yyyy-MM-dd}&lastDay={today.AddDays(2):yyyy-MM-dd}");
        var closed = await person.PutAsJsonAsync($"/building/areas/{free}/closure", body);
        var reopened = await person.PutAsync($"/building/areas/{shut}/reopen", null);
        var listed = (await person.GetFromJsonAsync<JsonElement>("/building/areas")).EnumerateArray()
            .ToDictionary(a => a.GetProperty("name").GetString()!, a => a.GetProperty("status").GetProperty("state").GetString());

        Assert.Equal((expected, expected, expected), (seen.StatusCode, closed.StatusCode, reopened.StatusCode));
        var allowed = expected == HttpStatusCode.OK;
        Assert.Equal((allowed ? "ClosedUntil" : "Open", allowed ? "Open" : "ClosedUntil"), (listed["Quadra"], listed["Salão"]));
    }

    [Fact]
    public async Task Bookings_that_compete_for_a_day_give_way_and_a_monthly_limit_and_a_draw_decide_who_gets_it()
    {
        var (manager, phone) = await CondoWithResident("Edifício Sorteio");
        var resident = await api.LoginAsync((await manager.GetFromJsonAsync<JsonElement>("/members")).EnumerateArray()
            .First(m => m.GetProperty("role").GetString() == "Resident").GetProperty("email").GetString()!);
        Model(_ => Understood(Intent.Greeting));
        await Say(phone, "oi");
        var today = api.Today;
        var month = new DateOnly(today.Year, today.Month, 1).AddMonths(1);
        var (dayA, dayB, dayC, dayD) = (month.AddDays(5), month.AddDays(6), month.AddMonths(1).AddDays(5), month.AddMonths(1).AddDays(9));
        string Written(DateOnly d) => d.ToString("dd/MM/yyyy", System.Globalization.CultureInfo.InvariantCulture);
        async Task<JsonElement> Json(HttpResponseMessage response) => await response.Content.ReadFromJsonAsync<JsonElement>();
        Task<HttpResponseMessage> Ask(HttpClient who, Guid area, DateOnly date) => who.PostAsJsonAsync("/building/reservations", new { areaId = area, date });
        var badLimit = await manager.PostAsJsonAsync("/building/areas", new { name = "Sala", booking = new { mode = "Team", period = "Day", maxPerMonth = 0 } });
        var hallBody = await Json(await manager.PostAsJsonAsync("/building/areas", new { name = "Salão", booking = new { mode = "Team", period = "Day", maxPerMonth = 1 } }));
        var hall = hallBody.GetProperty("id").GetGuid();
        var pool = (await Json(await manager.PostAsJsonAsync("/building/areas", new { name = "Piscina", booking = new { mode = "Elsewhere", link = "https://portal.exemplo.test" } }))).GetProperty("id").GetGuid();
        var before = api.Chat.SentTo(phone).Count;

        var mine = (await Json(await Ask(resident, hall, dayA))).GetProperty("id").GetGuid();
        var twice = await Ask(resident, hall, dayA);
        var overLimit = await Ask(resident, hall, dayB);
        var rivalAsked = await Ask(manager, hall, dayA);
        var rival = (await Json(rivalAsked)).GetProperty("id").GetGuid();
        var teamOverLimit = await Ask(manager, hall, dayB);
        var waiting = (await resident.GetFromJsonAsync<JsonElement>($"/building/areas/{hall}/taken")).EnumerateArray()
            .Select(t => (t.GetProperty("date").GetString(), t.GetProperty("waiting").GetBoolean())).ToList();
        var rivalConfirmed = await manager.PutAsync($"/building/reservations/{rival}/confirm", null);
        var toldGaveWay = await Told(phone, before + 1);
        var lateConfirm = await manager.PutAsync($"/building/reservations/{mine}/confirm", null);
        var held = (await resident.GetFromJsonAsync<JsonElement>($"/building/areas/{hall}/taken")).EnumerateArray()
            .Select(t => (t.GetProperty("date").GetString(), t.GetProperty("waiting").GetBoolean())).ToList();
        var lost = (await resident.GetFromJsonAsync<JsonElement>("/building/reservations")).EnumerateArray().Single();
        var afterLosing = await Ask(resident, hall, dayA);
        // The booking that gave way no longer counts for the limit of the month.
        var freed = await Ask(resident, hall, dayB.AddDays(1));

        var drawOnTaken = await manager.PostAsJsonAsync("/building/draws", new { areaId = hall, date = dayA, title = "Festa" });
        var noTitle = await manager.PostAsJsonAsync("/building/draws", new { areaId = hall, date = dayC, title = " " });
        var elsewhere = await manager.PostAsJsonAsync("/building/draws", new { areaId = pool, date = dayC, title = "Festa" });
        var noArea = await manager.PostAsJsonAsync("/building/draws", new { areaId = Guid.NewGuid(), date = dayC, title = "Festa" });
        var byResident = await resident.PostAsJsonAsync("/building/draws", new { areaId = hall, date = dayC, title = "Festa" });
        var created = await manager.PostAsJsonAsync("/building/draws", new { areaId = hall, date = dayC, title = " Festa junina " });
        var draw = await Json(created);
        var drawId = draw.GetProperty("id").GetGuid();
        var duplicate = await manager.PostAsJsonAsync("/building/draws", new { areaId = hall, date = dayC, title = "Outra" });
        var spare = (await Json(await manager.PostAsJsonAsync("/building/draws", new { areaId = hall, date = dayD, title = "Sobra" }))).GetProperty("id").GetGuid();
        var entry = await Json(await Ask(resident, hall, dayC));
        var teamEntry = await Json(await Ask(manager, hall, dayC));
        var byHand = await manager.PutAsync($"/building/reservations/{entry.GetProperty("id").GetGuid()}/confirm", null);
        var seenByResident = (await resident.GetFromJsonAsync<JsonElement>("/building/draws")).EnumerateArray().ToList();
        var seenByTeam = (await manager.GetFromJsonAsync<JsonElement>("/building/draws")).EnumerateArray().ToList();
        var residentRuns = await resident.PutAsync($"/building/draws/{drawId}/run", null);
        var removedSpare = await manager.PutAsync($"/building/draws/{spare}/remove", null);
        var removedTwice = await manager.PutAsync($"/building/draws/{spare}/remove", null);
        var ran = await manager.PutAsync($"/building/draws/{drawId}/run", null);
        var winner = (await Json(ran)).EnumerateArray().Single();
        var toldDraw = await Told(phone, before + 2);
        var ranTwice = await manager.PutAsync($"/building/draws/{drawId}/run", null);
        var removedAfter = await manager.PutAsync($"/building/draws/{drawId}/remove", null);
        var noDraw = await manager.PutAsync($"/building/draws/{Guid.NewGuid()}/run", null);
        var after = (await manager.GetFromJsonAsync<JsonElement>("/building/reservations")).EnumerateArray().Where(r => r.GetProperty("date").GetString() == dayC.ToString("yyyy-MM-dd")).ToList();
        var closed = (await manager.GetFromJsonAsync<JsonElement>("/building/draws")).EnumerateArray().Single();

        Assert.Equal((HttpStatusCode.BadRequest, 1), (badLimit.StatusCode, hallBody.GetProperty("booking").GetProperty("maxPerMonth").GetInt32()));
        Assert.Equal((HttpStatusCode.Conflict, HttpStatusCode.Conflict, HttpStatusCode.Created, HttpStatusCode.Created), (twice.StatusCode, overLimit.StatusCode, rivalAsked.StatusCode, teamOverLimit.StatusCode));
        Assert.Equal("building.reservation_duplicate", (await Json(twice)).GetProperty("error_code").GetString());
        Assert.Equal("building.reservation_month_limit", (await Json(overLimit)).GetProperty("error_code").GetString());
        Assert.Equal([(dayA.ToString("yyyy-MM-dd"), true), (dayB.ToString("yyyy-MM-dd"), true)], waiting);
        Assert.Equal((HttpStatusCode.OK, HttpStatusCode.Conflict), (rivalConfirmed.StatusCode, lateConfirm.StatusCode));
        Assert.Equal($"A sua reserva de *Salão* para {Written(dayA)} não foi aprovada: outra reserva foi confirmada para esse horário.", toldGaveWay);
        Assert.Equal((dayA.ToString("yyyy-MM-dd"), false), held[0]);
        Assert.Equal((mine, "Refused", "OtherConfirmed"), (lost.GetProperty("id").GetGuid(), lost.GetProperty("status").GetString(), lost.GetProperty("cause").GetString()));
        Assert.Equal((HttpStatusCode.Conflict, HttpStatusCode.Created), (afterLosing.StatusCode, freed.StatusCode));
        Assert.Equal("building.reservation_slot_taken", (await Json(afterLosing)).GetProperty("error_code").GetString());

        Assert.Equal((HttpStatusCode.Conflict, HttpStatusCode.BadRequest, HttpStatusCode.BadRequest, HttpStatusCode.NotFound, HttpStatusCode.Forbidden, HttpStatusCode.Created, HttpStatusCode.Conflict),
            (drawOnTaken.StatusCode, noTitle.StatusCode, elsewhere.StatusCode, noArea.StatusCode, byResident.StatusCode, created.StatusCode, duplicate.StatusCode));
        Assert.Equal(("Salão", dayC.ToString("yyyy-MM-dd"), "Festa junina", true), (draw.GetProperty("areaName").GetString(), draw.GetProperty("date").GetString(), draw.GetProperty("title").GetString(), draw.GetProperty("open").GetBoolean()));
        Assert.Equal(("Pending", "Pending"), (entry.GetProperty("status").GetString(), teamEntry.GetProperty("status").GetString()));
        Assert.Equal((HttpStatusCode.Conflict, "building.reservation_in_draw"), (byHand.StatusCode, (await Json(byHand)).GetProperty("error_code").GetString()));
        Assert.Equal([(drawId, JsonValueKind.Null), (spare, JsonValueKind.Null)], seenByResident.Select(d => (d.GetProperty("id").GetGuid(), d.GetProperty("entries").ValueKind)));
        Assert.Equal([(drawId, 2), (spare, 0)], seenByTeam.Select(d => (d.GetProperty("id").GetGuid(), d.GetProperty("entries").GetInt32())));
        Assert.Equal((HttpStatusCode.Forbidden, HttpStatusCode.NoContent, HttpStatusCode.NotFound), (residentRuns.StatusCode, removedSpare.StatusCode, removedTwice.StatusCode));
        Assert.Equal((HttpStatusCode.OK, HttpStatusCode.Conflict, HttpStatusCode.Conflict, HttpStatusCode.NotFound), (ran.StatusCode, ranTwice.StatusCode, removedAfter.StatusCode, noDraw.StatusCode));
        var residentWon = winner.GetProperty("id").GetGuid() == entry.GetProperty("id").GetGuid();
        Assert.Equal(residentWon
            ? $"A sua reserva de *Salão* para {Written(dayC)} foi confirmada."
            : $"A sua reserva de *Salão* para {Written(dayC)} foi a sorteio e não foi sorteada.", toldDraw);
        Assert.Equal(["Confirmed", "Refused"], after.Select(r => r.GetProperty("status").GetString()).Order());
        Assert.Equal("NotDrawn", after.Single(r => r.GetProperty("status").GetString() == "Refused").GetProperty("cause").GetString());
        Assert.Equal((drawId, false), (closed.GetProperty("id").GetGuid(), closed.GetProperty("open").GetBoolean()));
    }

    [Fact]
    public async Task A_follow_up_saying_the_answer_did_not_settle_it_opens_a_request_about_the_question()
    {
        var (manager, phone) = await CondoWithResident("Edifício Insatisfeito");
        Model(input => input.Awaiting == Awaiting.Offer
            ? Understood(Intent.OpenRequest, "CommonAreas", "Horário da piscina")
            : Understood(Intent.OfferRequest, "CommonAreas", "Horário da piscina"));
        api.Knowledge.Answer = (_, _) => "Das 8h às 22h. (Regimento interno)";
        await Library(manager, Scan, "regimento.jpg");

        var answer = Assert.Single(await Say(phone, "até que horas vai a piscina?"));
        var nothingYet = (await manager.GetFromJsonAsync<JsonElement>("/tickets")).GetArrayLength();
        var opened = Assert.Single(await Say(phone, "isso tá errado, quero falar com a equipe"));

        Assert.StartsWith("Das 8h às 22h.", answer);
        Assert.Equal(0, nothingYet);
        Assert.StartsWith("Abri um chamado (Áreas comuns): \"Horário da piscina\". Protocolo: *", opened);
        Assert.Contains(api.Interpreter.Seen, s => s.Earlier == "até que horas vai a piscina?" && s.Awaiting == Awaiting.Offer);
        // An ask that was answered and then became a request counts once, as a request, and the message links to it.
        var ticket = (await OnlyTicket(manager)).GetProperty("ticket");
        var summary = await manager.GetFromJsonAsync<JsonElement>("/conversations/summary");
        var written = (await manager.GetFromJsonAsync<JsonElement>($"/conversations/{ticket.GetProperty("openedByUserId").GetGuid()}")).EnumerateArray().Where(m => m.GetProperty("fromPerson").GetBoolean()).ToList();
        Assert.Equal((0, 1, 0, 1), (summary.GetProperty("answered").GetInt32(), summary.GetProperty("requestsOpened").GetInt32(), summary.GetProperty("noAnswer").GetInt32(), summary.GetProperty("asks").GetInt32()));
        Assert.Equal([JsonValueKind.Null, JsonValueKind.String], written.Select(m => m.GetProperty("outcome").ValueKind));
        Assert.Equal(("RequestOpened", ticket.GetProperty("id").GetGuid()), (written[1].GetProperty("outcome").GetString(), written[1].GetProperty("requestId").GetGuid()));
        Assert.Equal(JsonValueKind.Null, written[0].GetProperty("requestId").ValueKind);
        Assert.Equal(ticket.GetProperty("number").GetInt64(), written[1].GetProperty("requestNumber").GetInt64());
        Assert.Equal(JsonValueKind.Null, written[0].GetProperty("requestNumber").ValueKind);
    }

    [Fact]
    public async Task Danger_comes_with_the_emergency_numbers_and_another_subject_is_turned_away()
    {
        var (_, phone) = await CondoWithResident("Edifício Alerta");
        Model(input => input.Text.Contains("fumaça")
            ? Understood(Intent.OpenRequest, "Maintenance", "Fumaça no quadro de luz do 3º andar", emergency: true)
            : Understood(Intent.OutOfScope));

        var danger = Assert.Single(await Say(phone, "tá saindo fumaça do quadro de luz do 3º andar"));
        var other = Assert.Single(await Say(phone, "qual a previsão do tempo amanhã?"));

        Assert.StartsWith("Se há perigo agora, ligue 193 (Bombeiros) ou 190 (Polícia).\n\nAbri um chamado (Manutenção): \"Fumaça no quadro de luz do 3º andar\".", danger);
        Assert.Equal("Por aqui eu cuido das coisas do Edifício Alerta: chamados e avisos. Posso ajudar com algum deles?", other);
    }

    [Fact]
    public async Task An_emergency_opens_an_urgent_request_and_emails_the_team_of_that_building_and_only_it()
    {
        var (managerEmail, staffEmail, counselorEmail) = (Mail("sindico"), Mail("equipe"), Mail("conselho"));
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Urgente", managerEmail);
        await api.AddMemberAsync(condoId, staffEmail, Sindico.Identity.Domain.Role.Staff);
        await api.AddMemberAsync(condoId, counselorEmail, Sindico.Identity.Domain.Role.Counselor);
        var manager = await api.LoginAsync(managerEmail);
        var rest = Interlocked.Increment(ref _next).ToString("D9")[1..];
        var residentEmail = Mail("morador");
        (await manager.PostAsJsonAsync("/members", new { name = "Rita Moradora", email = residentEmail, role = "Resident", phone = $"(51) 9{rest[..4]}-{rest[4..]}" }))
            .EnsureSuccessStatusCode();
        var phone = $"5551{rest}";
        var (otherManagerEmail, otherStaffEmail) = (Mail("sindico-outro"), Mail("equipe-outra"));
        var (otherCondo, _) = await api.RegisterCondoAsync("Edifício Vizinho", otherManagerEmail);
        await api.AddMemberAsync(otherCondo, otherStaffEmail, Sindico.Identity.Domain.Role.Staff);
        Model(input => input.Text.Contains("gás")
            ? Understood(Intent.OpenRequest, "Maintenance", "Cheiro de gás no hall", emergency: true)
            : Understood(Intent.OpenRequest, "Maintenance", "Lâmpada queimada"));
        string[] everyone = [managerEmail, staffEmail, counselorEmail, residentEmail, otherManagerEmail, otherStaffEmail];
        List<SentEmail> Alerts() =>
            [.. api.Emails.Sent.Where(m => everyone.Contains(m.To) && m.Subject.StartsWith("Chamado urgente", StringComparison.Ordinal))];

        await Say(phone, "a lâmpada do corredor queimou");
        var afterCommon = Alerts();
        var before = api.Clock.GetUtcNow();
        await Say(phone, "tá com um cheiro forte de gás no hall");
        var after = api.Clock.GetUtcNow();

        var tickets = (await manager.GetFromJsonAsync<JsonElement>("/tickets")).EnumerateArray().ToList();
        Assert.Equal(2, tickets.Count);
        var urgent = tickets[0];
        Assert.Equal(("Cheiro de gás no hall", true), (urgent.GetProperty("subject").GetString(), urgent.GetProperty("urgent").GetBoolean()));
        Assert.False(tickets[1].GetProperty("urgent").GetBoolean());
        Assert.Equal(JsonValueKind.Null, tickets[1].GetProperty("alertedAt").ValueKind);
        // The alert is stamped by the clock of the server, right after the request is opened.
        var (openedAt, alertedAt) = (urgent.GetProperty("openedAt").GetDateTimeOffset(), urgent.GetProperty("alertedAt").GetDateTimeOffset());
        Assert.InRange(openedAt, before, after);
        Assert.InRange(alertedAt, openedAt, after);

        Assert.Empty(afterCommon);
        // The manager and the staff of the building, once each; never the board, the residents or another building.
        var alerts = Alerts();
        Assert.Equal(new[] { managerEmail, staffEmail }.Order(StringComparer.Ordinal), alerts.Select(a => a.To).Order(StringComparer.Ordinal));
        var number = urgent.GetProperty("number").GetInt64();
        Assert.All(alerts, a => Assert.Equal($"Chamado urgente {number} no Edifício Urgente", a.Subject));
        Assert.All(alerts, a => Assert.Contains("tá com um cheiro forte de gás no hall", a.Body));
    }

    [Fact]
    public async Task The_numbers_still_work_and_a_model_that_fails_falls_back_to_the_options()
    {
        var (_, phone) = await CondoWithResident("Edifício Reserva");
        Model(_ => null);
        var seenBefore = api.Interpreter.Seen.Count(s => s.Text == "2");

        var options = Assert.Single(await Say(phone, "meu chuveiro queimou"));
        var mine = Assert.Single(await Say(phone, "2"));

        Assert.StartsWith("Olá, Rita. Este é o atendimento do Edifício Reserva.", options);
        Assert.Contains("1. Abrir um chamado", options);
        Assert.StartsWith("Você ainda não tem chamados.", mine);
        Assert.Equal(seenBefore, api.Interpreter.Seen.Count(s => s.Text == "2"));
    }

    [Fact]
    public async Task Without_the_model_a_photo_waits_for_the_request_opened_by_the_numbers()
    {
        var (manager, phone) = await CondoWithResident("Edifício Menu");

        var kept = Assert.Single(await Photo(phone));
        await Say(phone, "1");
        await Say(phone, "1");
        var opened = Assert.Single(await Say(phone, "Lâmpada queimada no corredor"));
        var audio = Assert.Single(await Send(phone, new { type = "audio", audio = new { id = "a1" } }));
        var bad = Assert.Single(await Send(phone, new { type = "document", document = new { id = api.Media.Add(Encoding.ASCII.GetBytes("PK planilha")), filename = "contas.xlsx" } }));

        Assert.Equal("Recebi o arquivo. Responda 1 para abrir um chamado e ele vai junto.", kept);
        Assert.Contains("Os arquivos que você mandou foram junto.", opened);
        Assert.Single((await OnlyTicket(manager)).GetProperty("attachments").EnumerateArray());
        Assert.Equal("Ainda não consigo ouvir áudio nem ver vídeo. Escreva uma mensagem, ou mande foto ou PDF.", audio);
        Assert.Equal("Não consegui usar o arquivo. Mande uma foto (JPG ou PNG) ou um PDF de até 10 MB.", bad);
    }

    [Fact]
    public async Task A_resident_asks_whether_a_day_is_free_and_books_it_in_the_conversation()
    {
        var (manager, phone) = await CondoWithResident("Edifício Reserva na Conversa");
        var (_, stranger) = await CondoWithResident("Edifício Sem Áreas");
        var culture = System.Globalization.CultureInfo.GetCultureInfo("pt-BR");
        var today = api.Today;
        var (day, other) = (today.AddDays(10), today.AddDays(11));
        string Short(DateOnly d) => d.ToString("dddd, dd/MM", culture);
        string Long(DateOnly d) => d.ToString("dddd, dd/MM/yyyy", culture);
        (await manager.PostAsJsonAsync("/building/areas", new { name = "Bar 1", booking = new { mode = "Team", period = "Day", notes = "Taxa de R$ 350,00 por reserva." } })).EnsureSuccessStatusCode();
        (await manager.PostAsJsonAsync("/building/areas", new
        {
            name = "Salão",
            booking = new { mode = "Team", period = "Shift", needsApproval = false, shifts = new[] { new { name = "Tarde", start = "13:00", end = "18:00" }, new { name = "Noite", start = "19:00", end = "23:00" } } },
        })).EnsureSuccessStatusCode();
        (await manager.PostAsJsonAsync("/building/areas", new { name = "Piscina", booking = new { mode = "Elsewhere", link = "https://portal.exemplo.test" } })).EnsureSuccessStatusCode();
        Interpretation Booking(Intent intent, string area, DateOnly? date, string shift = "") => Understood(intent) with { Area = area, Date = date, Shift = shift };

        Model(_ => Booking(Intent.AreaDay, "Bar 1", day));
        var free = Assert.Single(await Say(phone, "o bar 1 está livre nesse dia?"));
        InterpreterInput? seen = null;
        Model(input => { seen ??= input; return Booking(Intent.BookArea, "Bar 1", day); });
        var asked = Assert.Single(await Say(phone, "quero sim"));
        var twice = Assert.Single(await Say(phone, "reserva o bar 1 nesse dia"));
        Model(_ => Booking(Intent.AreaDay, "Bar 1", day));
        var waited = Assert.Single(await Say(phone, "e o bar, está livre?"));
        Model(_ => Booking(Intent.BookArea, "Bar 1", null));
        var noDay = Assert.Single(await Say(phone, "quero reservar o bar 1"));
        Model(_ => Booking(Intent.BookArea, "", day));
        var noArea = Assert.Single(await Say(phone, "quero reservar nesse dia"));
        Model(_ => Booking(Intent.BookArea, "Bar 1", today.AddDays(-2)));
        var past = Assert.Single(await Say(phone, "reserva o bar anteontem"));
        Model(_ => Booking(Intent.AreaDay, "Salão", other));
        var byShift = Assert.Single(await Say(phone, "o salão está livre?"));
        Model(_ => Booking(Intent.BookArea, "Salão", other, "noite"));
        var atOnce = Assert.Single(await Say(phone, "noite"));
        Model(_ => Booking(Intent.AreaDay, "Salão", other, "Noite"));
        var taken = Assert.Single(await Say(phone, "e à noite?"));
        Model(_ => Booking(Intent.AreaDay, "Salão", other));
        var oneLeft = Assert.Single(await Say(phone, "e o salão nesse dia?"));
        Model(_ => Booking(Intent.BookArea, "Bar 1", day));
        var nothingToBook = Assert.Single(await Say(stranger, "quero reservar o bar"));
        var bookings = (await manager.GetFromJsonAsync<JsonElement>("/building/reservations")).EnumerateArray()
            .Select(r => (r.GetProperty("areaName").GetString(), r.GetProperty("date").GetString(), r.GetProperty("shift").GetString(), r.GetProperty("status").GetString())).ToList();

        Assert.Equal($"*Bar 1* está *livre* em {Short(day)}. Quer que eu peça a reserva?", free);
        Assert.Equal(Awaiting.Details, seen!.Awaiting);
        Assert.EndsWith($"[booking wanted: area=Bar 1; date={day:yyyy-MM-dd}; shift=]", seen.Earlier);
        Assert.Equal([("Bar 1", 0), ("Salão", 2)], seen.Areas!.Select(a => (a.Name, a.Shifts.Count)));
        Assert.Equal(["Tarde", "Noite"], seen.Areas![1].Shifts);
        Assert.Equal($"Pedi a reserva de *Bar 1* para *{Long(day)}*. A administração confirma e eu aviso aqui.\nSobre a reserva: Taxa de R$ 350,00 por reserva.\nPara cancelar, é só me pedir aqui, até a véspera.", asked);
        Assert.StartsWith($"Não consegui pedir *Bar 1* em {Short(day)}: ", twice);
        Assert.Equal($"Alguém já pediu *Bar 1* em {Short(day)}, e a administração escolhe qual pedido confirmar. Quer que eu peça para você também?", waited);
        Assert.Equal("Para que dia você quer *Bar 1*?", noDay);
        Assert.Equal("Qual área você quer reservar? Bar 1, Salão.", noArea);
        Assert.Equal("Esse dia já passou. Para que dia você quer *Bar 1*?", past);
        Assert.Equal($"*Salão* em {Short(other)}, por turno:\nTarde: *livre*\nNoite: *livre*\nMe diga o turno e eu peço a reserva.", byShift);
        Assert.Equal($"Reserva confirmada: *Salão* em *{Long(other)}*, Noite.\nPara cancelar, é só me pedir aqui, até a véspera.", atOnce);
        Assert.Equal($"*Salão* *já está reservado* em {Short(other)}, Noite.", taken);
        Assert.Equal($"*Salão* em {Short(other)}, por turno:\nTarde: *livre*\nNoite: já reservado\nMe diga o turno e eu peço a reserva.", oneLeft);
        Assert.StartsWith("Não encontrei essa informação", nothingToBook);
        Assert.Equal(2, bookings.Count);
        Assert.Contains(("Bar 1", day.ToString("yyyy-MM-dd"), "", "Pending"), bookings);
        Assert.Contains(("Salão", other.ToString("yyyy-MM-dd"), "Noite", "Confirmed"), bookings);
    }

    [Fact]
    public async Task A_resident_asks_for_a_document_and_receives_its_file_in_the_conversation()
    {
        var (manager, phone) = await CondoWithResident("Edifício Documento na Conversa");
        var (_, stranger) = await CondoWithResident("Edifício Sem Documentos");
        Model(_ => Understood(Intent.SendDocument) with { Document = "Regimento interno" });
        var none = Assert.Single(await Say(phone, "me manda o regimento?"));
        await Library(manager, Scan, "regimento.jpg", answers: false);
        InterpreterInput? seen = null;
        Model(input => { seen = input; return Understood(Intent.SendDocument) with { Document = "Regimento interno" }; });
        var sent = Assert.Single(await Say(phone, "me manda o regimento?"));
        Model(_ => Understood(Intent.SendDocument));
        var which = Assert.Single(await Say(phone, "me manda a convenção?"));
        InterpreterInput? elsewhere = null;
        Model(input => { elsewhere = input; return Understood(Intent.SendDocument) with { Document = "Regimento interno" }; });
        var other = Assert.Single(await Say(stranger, "me manda o regimento?"));

        Assert.StartsWith("O prédio ainda não tem documentos cadastrados aqui.", none);
        Assert.Equal(["Regimento interno"], seen!.Documents);
        Assert.Equal("[regimento.jpg image/jpeg] Segue o documento: Regimento interno", sent);
        Assert.Equal("Qual documento você quer? Tenho estes:\n- Regimento interno", which);
        Assert.Empty(elsewhere!.Documents!);
        Assert.StartsWith("O prédio ainda não tem documentos cadastrados aqui.", other);
    }

    [Fact]
    public async Task A_resident_cancels_a_booking_in_the_conversation_until_the_day_before()
    {
        var (manager, phone) = await CondoWithResident("Edifício Cancela na Conversa");
        var (_, stranger) = await CondoWithResident("Edifício Sem Reserva");
        var resident = await api.LoginAsync((await manager.GetFromJsonAsync<JsonElement>("/members")).EnumerateArray()
            .First(m => m.GetProperty("role").GetString() == "Resident").GetProperty("email").GetString()!);
        var culture = System.Globalization.CultureInfo.GetCultureInfo("pt-BR");
        var today = api.Today;
        var (near, far) = (today.AddDays(8), today.AddDays(9));
        string Short(DateOnly d) => d.ToString("dddd, dd/MM", culture);
        string Long(DateOnly d) => d.ToString("dddd, dd/MM/yyyy", culture);
        var bar = (await (await manager.PostAsJsonAsync("/building/areas", new { name = "Bar 1", booking = new { mode = "Team", period = "Day", needsApproval = false } })).Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        Interpretation Cancel(DateOnly? date = null) => Understood(Intent.CancelBooking) with { Area = date is null ? "" : "Bar 1", Date = date };
        async Task<Guid> Book(DateOnly date) =>
            (await (await resident.PostAsJsonAsync("/building/reservations", new { areaId = bar, date })).Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();

        Model(_ => Cancel());
        var nothing = Assert.Single(await Say(phone, "cancela minha reserva"));
        var onTheDay = await Book(today);
        var tooLate = Assert.Single(await Say(phone, "cancela minha reserva"));
        var onTheSite = await resident.PutAsJsonAsync($"/building/reservations/{onTheDay}/cancel", new { });
        var toldBefore = api.Chat.SentTo(phone).Count;
        var byTeam = await manager.PutAsJsonAsync($"/building/reservations/{onTheDay}/cancel", new { reason = "Pedido do morador." });
        // The team's cancelling is told in the background: wait for it, or it may arrive inside the next answer.
        var toldByTeam = await Told(phone, toldBefore + 1);
        await Book(near);
        await Book(far);
        var which = Assert.Single(await Say(phone, "cancela minha reserva"));
        Model(_ => Cancel(far));
        var done = Assert.Single(await Say(phone, "a segunda"));
        Model(_ => Cancel());
        var last = Assert.Single(await Say(phone, "cancela a outra também"));
        var elsewhere = Assert.Single(await Say(stranger, "cancela minha reserva"));
        var left = (await manager.GetFromJsonAsync<JsonElement>("/building/reservations")).EnumerateArray().Select(r => r.GetProperty("status").GetString()).ToList();

        Assert.Equal("Não encontrei reserva sua para cancelar.", nothing);
        Assert.Equal($"Não consegui cancelar *Bar 1* em {Short(today)}: A reserva pode ser cancelada até a véspera. Fale com a administração.", tooLate);
        Assert.Equal(HttpStatusCode.Conflict, onTheSite.StatusCode);
        Assert.Equal(HttpStatusCode.OK, byTeam.StatusCode);
        Assert.Equal($"A sua reserva de *Bar 1* para {today.ToString("dd/MM/yyyy", culture)} foi cancelada pela administração.\nMotivo: Pedido do morador.", toldByTeam);
        Assert.Equal($"Qual reserva você quer cancelar?\n- Bar 1, {Short(near)}\n- Bar 1, {Short(far)}", which);
        Assert.Equal($"Cancelei a sua reserva de *Bar 1* em *{Long(far)}*.", done);
        Assert.Equal($"Cancelei a sua reserva de *Bar 1* em *{Long(near)}*.", last);
        Assert.Equal("Não encontrei reserva sua para cancelar.", elsewhere);
        Assert.All(left, status => Assert.Equal("Cancelled", status));
        Assert.Equal(3, left.Count);
    }

    [Fact]
    public async Task Asked_about_polls_in_free_text_the_options_come_and_the_number_given_is_the_vote_the_model_never_picks()
    {
        var (manager, phone) = await CondoWithResident("Edifício Votação");
        var rita = (await manager.GetFromJsonAsync<JsonElement>("/members")).EnumerateArray().Single(m => m.GetProperty("name").GetString() == "Rita Moradora").GetProperty("userId").GetGuid();
        (await manager.PostAsJsonAsync("/units", new { part = "", numbers = new[] { "301" } })).EnsureSuccessStatusCode();
        var unit = (await manager.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray().Single().GetProperty("id").GetGuid();
        var lastDay = api.Today.AddDays(4);
        var opened = await manager.PostAsJsonAsync("/building/polls", new { question = "Liberar pets na piscina?", options = new[] { "Sim", "Não" }, lastDay = lastDay.ToString("yyyy-MM-dd") });
        Assert.Equal(HttpStatusCode.Created, opened.StatusCode);
        // Linked to the unit only after the poll was told to who could vote, so the person has to ask for it.
        await api.JobsDoneAsync(_condoOf[phone]);
        (await manager.PutAsJsonAsync($"/units/{unit}/residents/{rita}", new { kind = "Tenant" })).EnsureSuccessStatusCode();

        var read = new List<string>();
        Model(input =>
        {
            read.Add(input.Text);
            return Understood(input.Text.Contains("enquete") ? Intent.Polls : Intent.Greeting);
        });

        var ballot = Assert.Single(await Say(phone, "tem alguma enquete aberta?"));
        var voted = Assert.Single(await Say(phone, "2"));
        await Say(phone, "tem enquete?");
        var moved = Assert.Single(await Say(phone, "obrigada, era isso"));
        var mine = Assert.Single((await manager.GetFromJsonAsync<JsonElement>("/building/polls")).EnumerateArray()).GetProperty("voted").GetInt32();

        Assert.Equal(
            $"*Liberar pets na piscina?*\nVotação até {lastDay:dd/MM} às 20:00. O voto é secreto: a equipe vê quem votou, nunca o que você escolheu.\n\n1. Sim\n2. Não\n\nResponda com o número da sua opção.",
            ballot);
        Assert.Equal($"Voto registrado: *Não*. Você pode mudar até {lastDay:dd/MM} às 20:00.", voted);
        Assert.StartsWith("Olá, Rita.", moved);
        Assert.Equal(["tem alguma enquete aberta?", "tem enquete?", "obrigada, era isso"], read);
        Assert.Equal(1, mine);
        // The options and the vote are one ask; the poll seen again and left is another. The thanks is none.
        var summary = await manager.GetFromJsonAsync<JsonElement>("/conversations/summary");
        Assert.Equal((2, 2, 4), (summary.GetProperty("answered").GetInt32(), summary.GetProperty("asks").GetInt32(), summary.GetProperty("messages").GetInt32()));
        Assert.Equal(2, Topics(summary)["DocumentsAndNotices"]);
    }

    private static Dictionary<string, int> Topics(JsonElement summary) =>
        summary.GetProperty("answeredByTopic").EnumerateArray().ToDictionary(t => t.GetProperty("topic").GetString()!, t => t.GetProperty("count").GetInt32());

    [Fact]
    public async Task Each_ask_is_counted_once_under_its_topic_however_many_messages_it_took()
    {
        var (manager, phone) = await CondoWithResident("Edifício Contagem");
        var day = api.Today.AddDays(10);
        (await manager.PostAsJsonAsync("/building/areas", new { name = "Bar 1", booking = new { mode = "Team", period = "Day" } })).EnsureSuccessStatusCode();
        await Library(manager, Scan, "regimento.jpg");
        api.Knowledge.Answer = (question, _) => question.Contains("piscina") ? "Das 8h às 22h. (Regimento interno)" : null;
        Interpretation Booking(Intent intent, DateOnly? date) => Understood(intent) with { Area = "Bar 1", Date = date };

        // A booking in four messages: no day yet, the day is free, the person goes on, the booking is asked for.
        Model(_ => Booking(Intent.BookArea, null));
        await Say(phone, "quero reservar o bar 1");
        Model(_ => Booking(Intent.AreaDay, day));
        await Say(phone, "está livre nesse dia?");
        Model(_ => Booking(Intent.BookArea, day));
        await Say(phone, "quero sim");
        // A document in two messages: which one, then the file.
        Model(_ => Understood(Intent.SendDocument));
        var which = Assert.Single(await Say(phone, "me manda um documento"));
        Model(_ => Understood(Intent.SendDocument) with { Document = "Regimento interno" });
        await Say(phone, "o regimento");
        // Two questions in a row are two asks, and a greeting is none.
        Model(_ => Understood(Intent.OfferRequest, subject: "Question"));
        await Say(phone, "até que horas vai a piscina?");
        await Say(phone, "tem vaga para visitante?");
        Model(_ => Understood(Intent.Greeting));
        await Say(phone, "obrigada");
        Model(_ => Understood(Intent.Notices));
        await Say(phone, "tem algum aviso?");
        Model(_ => Understood(Intent.MyRequests));
        await Say(phone, "e os meus chamados?");

        var summary = await manager.GetFromJsonAsync<JsonElement>("/conversations/summary");
        var person = (await manager.GetFromJsonAsync<JsonElement>("/conversations")).GetProperty("items")[0].GetProperty("userId").GetGuid();
        var written = (await manager.GetFromJsonAsync<JsonElement>($"/conversations/{person}")).EnumerateArray().Where(m => m.GetProperty("fromPerson").GetBoolean())
            .Select(m => (m.GetProperty("text").GetString(), m.GetProperty("outcome").GetString(), m.GetProperty("topic").GetString())).ToList();
        var unanswered = Assert.Single(summary.GetProperty("unanswered").EnumerateArray());

        Assert.StartsWith("Qual documento você quer?", which);
        Assert.Equal((10, 5, 1, 0, 6), (summary.GetProperty("messages").GetInt32(), summary.GetProperty("answered").GetInt32(), summary.GetProperty("noAnswer").GetInt32(),
            summary.GetProperty("requestsOpened").GetInt32(), summary.GetProperty("asks").GetInt32()));
        Assert.Equal(["BuildingQuestion", "Booking", "DocumentsAndNotices", "Other"], summary.GetProperty("answeredByTopic").EnumerateArray().Select(t => t.GetProperty("topic").GetString()));
        Assert.Equal((1, 1, 3, 0), (Topics(summary)["BuildingQuestion"], Topics(summary)["Booking"], Topics(summary)["DocumentsAndNotices"], Topics(summary)["Other"]));
        Assert.Equal(
        [
            ("quero reservar o bar 1", null, null),
            ("está livre nesse dia?", null, null),
            ("quero sim", "Answered", "Booking"),
            ("me manda um documento", null, null),
            ("o regimento", "Answered", "DocumentsAndNotices"),
            ("até que horas vai a piscina?", "Answered", "BuildingQuestion"),
            ("tem vaga para visitante?", "NoAnswer", "BuildingQuestion"),
            ("obrigada", null, null),
            ("tem algum aviso?", "Answered", "DocumentsAndNotices"),
            ("e os meus chamados?", "Answered", "DocumentsAndNotices"),
        ], written);
        Assert.Equal("tem vaga para visitante?", unanswered.GetProperty("text").GetString());
        Assert.Contains(unanswered.GetProperty("id").GetGuid(), (await manager.GetFromJsonAsync<JsonElement>($"/conversations/{person}")).EnumerateArray().Select(m => m.GetProperty("id").GetGuid()));
    }

    [Fact]
    public async Task A_day_asked_about_and_left_counts_as_answered_and_a_request_about_something_else_does_not_replace_it()
    {
        var (manager, phone) = await CondoWithResident("Edifício Dia Livre");
        var day = api.Today.AddDays(10);
        (await manager.PostAsJsonAsync("/building/areas", new { name = "Bar 1", booking = new { mode = "Team", period = "Day" } })).EnsureSuccessStatusCode();

        Model(_ => Understood(Intent.AreaDay) with { Area = "Bar 1", Date = day });
        await Say(phone, "o bar 1 está livre nesse dia?");
        Model(_ => Understood(Intent.OpenRequest, "Maintenance", "Portão travando"));
        await Say(phone, "aliás, o portão da garagem tá travando");

        var summary = await manager.GetFromJsonAsync<JsonElement>("/conversations/summary");
        Assert.Equal((1, 1, 2, 1), (summary.GetProperty("answered").GetInt32(), summary.GetProperty("requestsOpened").GetInt32(), summary.GetProperty("asks").GetInt32(), Topics(summary)["Booking"]));
    }

    [Fact]
    public async Task By_the_numbers_a_request_the_notices_and_the_requests_of_the_person_each_count_as_one_ask()
    {
        var (manager, phone) = await CondoWithResident("Edifício Números");

        await Say(phone, "Oi");
        await Say(phone, "1");
        await Say(phone, "1");
        await Say(phone, "A lâmpada do corredor queimou");
        await Say(phone, "2");
        await Say(phone, "3");
        await Say(phone, "0");

        var summary = await manager.GetFromJsonAsync<JsonElement>("/conversations/summary");
        Assert.Equal((7, 2, 1, 0, 3), (summary.GetProperty("messages").GetInt32(), summary.GetProperty("answered").GetInt32(), summary.GetProperty("requestsOpened").GetInt32(),
            summary.GetProperty("noAnswer").GetInt32(), summary.GetProperty("asks").GetInt32()));
        Assert.Equal(2, Topics(summary)["DocumentsAndNotices"]);
    }

    [Theory]
    [InlineData("Manager", HttpStatusCode.OK, HttpStatusCode.OK)]
    [InlineData("DeputyManager", HttpStatusCode.OK, HttpStatusCode.OK)]
    [InlineData("Staff", HttpStatusCode.OK, HttpStatusCode.Forbidden)]
    [InlineData("Counselor", HttpStatusCode.Forbidden, HttpStatusCode.Forbidden)]
    [InlineData("Resident", HttpStatusCode.Forbidden, HttpStatusCode.Forbidden)]
    public async Task Who_handles_requests_reads_what_the_assistant_settled_and_only_the_manager_and_the_deputy_read_the_conversations(
        string role, HttpStatusCode expected, HttpStatusCode reading)
    {
        var (manager, phone) = await CondoWithResident($"Edifício Papel {role}");
        Model(_ => Understood(Intent.OfferRequest, subject: "Question"));
        await Say(phone, "tem vaga para visitante?");
        var person = (await manager.GetFromJsonAsync<JsonElement>("/conversations")).GetProperty("items")[0].GetProperty("userId").GetGuid();
        var email = Mail("papel");
        (await manager.PostAsJsonAsync("/members", new { name = "Pessoa do Papel", email, role })).EnsureSuccessStatusCode();
        var member = await api.LoginAsync(email);

        var summary = await member.GetAsync("/conversations/summary");
        var conversation = await member.GetAsync($"/conversations/{person}");
        var anonymous = await api.Anonymous().GetAsync("/conversations/summary");

        var list = await member.GetAsync("/conversations");
        var file = await member.GetAsync($"/conversations/{person}/messages/{Guid.NewGuid()}/file");

        Assert.Equal((expected, reading, HttpStatusCode.Unauthorized), (summary.StatusCode, conversation.StatusCode, anonymous.StatusCode));
        // The file of a message that does not exist is not found by who may read, and refused to the others.
        Assert.Equal((reading, reading == HttpStatusCode.OK ? HttpStatusCode.NotFound : reading), (list.StatusCode, file.StatusCode));
        foreach (var address in new[] { "/conversations", $"/conversations/{person}", $"/conversations/{person}/messages/{Guid.NewGuid()}/file" })
            Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonymous().GetAsync(address)).StatusCode);
        if (expected == HttpStatusCode.OK)
            Assert.Equal(1, (await summary.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("noAnswer").GetInt32());
    }
}
