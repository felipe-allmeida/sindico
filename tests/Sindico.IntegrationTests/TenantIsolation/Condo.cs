using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Sindico.Common.Files;
using Sindico.Common.Tenancy;
using Sindico.Persistence;
using Sindico.UnitTests.Support;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The identifiers of what one condo holds in every module, as the sweep sends them to the API.
/// </summary>
/// <remarks>
///     Every <see cref="Guid" /> property is the identifier of something in the condo, so <see cref="Ghost" /> can
///     replace them all with identifiers that exist nowhere.
/// </remarks>
public sealed record CondoIds
{
    public DateOnly Today { get; init; }
    public Guid Condo { get; init; }
    public Guid Manager { get; init; }
    public Guid Resident { get; init; }
    public string ResidentEmail { get; init; } = "";
    public Guid Unit { get; init; }
    public Guid Employee { get; init; }
    public Guid Ticket { get; init; }
    public Guid TicketAttachment { get; init; }
    public Guid File { get; init; }
    public Guid Entry { get; init; }
    public Guid Procurement { get; init; }
    public Guid Quote { get; init; }
    public string FindingKey { get; init; } = "";
    public string FindingMonth { get; init; } = "";
    public Guid Area { get; init; }
    public Guid AreaPhoto { get; init; }
    public Guid Reservation { get; init; }
    public Guid Draw { get; init; }
    public Guid Document { get; init; }
    public Guid Info { get; init; }
    public Guid Notice { get; init; }
    public Guid NoticeAttachment { get; init; }
    public Guid Obligation { get; init; }
    public Guid Completion { get; init; }
    public Guid Poll { get; init; }
    public Guid PollOption { get; init; }
    public Guid Commitment { get; init; }
    public Guid Survey { get; init; }
    public Guid Visit { get; init; }
    public Guid VisitPhoto { get; init; }
    public Guid Logo { get; init; }
    public Guid ChatMessage { get; init; }
    public Guid Device { get; init; }

    /// <summary>
    ///     Returns the same shape with identifiers that belong to no condo, to compare the answer to them with the
    ///     answer to the identifiers of a real condo.
    /// </summary>
    /// <returns>A copy in which every identifier and key is new.</returns>
    public CondoIds Ghost()
    {
        var ghost = this with
        {
            ResidentEmail = $"ninguem-{Guid.NewGuid():N}@exemplo.test",
            FindingKey = Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(32)),
        };
        foreach (var property in typeof(CondoIds).GetProperties(BindingFlags.Public | BindingFlags.Instance).Where(p => p.PropertyType == typeof(Guid)))
            property.SetValue(ghost, Guid.NewGuid());
        return ghost;
    }
}

/// <summary>
///     A condo with data in every module and the sessions of its manager and of one resident.
/// </summary>
public sealed record Condo(CondoIds Ids, HttpClient Manager, HttpClient Resident, string Tag)
{
    public static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3, 4, 5];

    /// <summary>
    ///     Returns a PDF whose text carries the tag of its condo, so its bytes are recognised wherever they leak.
    /// </summary>
    public static byte[] Pdf(string tag) => Encoding.ASCII.GetBytes($"%PDF-1.7\n{tag}\n%%EOF");

    /// <summary>
    ///     Returns a picture whose bytes carry the tag of its condo.
    /// </summary>
    public static byte[] Picture(string tag) => [.. Png, .. Encoding.ASCII.GetBytes(tag)];

    public static MultipartFormDataContent Form(string field, string name, byte[] bytes, params (string Name, string Value)[] fields)
    {
        var part = new ByteArrayContent(bytes);
        part.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        var form = new MultipartFormDataContent { { part, field, name } };
        foreach (var (key, value) in fields) form.Add(new StringContent(value), key);
        return form;
    }

    /// <summary>
    ///     Returns a statement of last month whose lines carry the tag, with the energy bill paid twice so the summary
    ///     points out a finding.
    /// </summary>
    public static byte[] Statement(DateOnly today, string tag, decimal energy)
    {
        var month = today.AddDays(1 - today.Day).AddMonths(-1);
        var competence = month.ToString("MM/yyyy", System.Globalization.CultureInfo.InvariantCulture);
        return StatementSheet.Statement(null,
        [
            StatementSheet.Line(month.AddDays(4), $"Cotas {tag}", null, competence: competence, credit: 50_000.00m),
            StatementSheet.Line(month.AddDays(5), $"Energia {tag}", energy, "CEEE Equatorial", competence),
            StatementSheet.Line(month.AddDays(17), $"Energia {tag}", energy, "CEEE Equatorial", competence),
        ], closing: 10_000.00m);
    }

    /// <summary>
    ///     Registers a condo through the API and fills every module with something that carries the tag.
    /// </summary>
    /// <param name="api">The running API.</param>
    /// <param name="tag">A word written in every text and file of the condo, to find it if it leaks.</param>
    /// <param name="full">Whether to add the statement and the survey, which the condo that probes leaves out.</param>
    /// <returns>The condo, its sessions and its identifiers.</returns>
    public static async Task<Condo> BuildAsync(ApiFixture api, string tag, bool full)
    {
        var managerEmail = $"sindico-{tag}-{Guid.NewGuid():N}@exemplo.test";
        var residentEmail = $"morador-{tag}-{Guid.NewGuid():N}@exemplo.test";
        var (condoId, managerId) = await api.RegisterCondoAsync($"Edifício {tag}", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        var today = api.Today;

        var residentId = (await Ok(await manager.PostAsJsonAsync("/members", new { name = $"Morador {tag}", email = residentEmail, role = "Resident" })))
            .GetProperty("userId").GetGuid();
        var resident = await api.LoginAsync(residentEmail);
        await Ok(await manager.PostAsJsonAsync("/units", new { block = "A", numbers = new[] { "101" } }));
        var unitId = (await manager.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray().Single().GetProperty("id").GetGuid();
        await Ok(await manager.PutAsJsonAsync($"/units/{unitId}/residents/{residentId}", new { kind = "Owner" }));
        var employeeId = (await Ok(await manager.PostAsJsonAsync("/members/employees", new
        {
            name = $"Employee {tag}", email = $"employee-{tag}@exemplo.test", jobFunction = "Caretaker",
            phone = "51 99999-0000", unitId, showContact = true,
        }))).GetProperty("id").GetGuid();

        var ticketId = await IdOf(await resident.PostAsJsonAsync("/tickets", new { subject = $"Vazamento {tag}", category = "Maintenance", body = $"Pinga no 101 {tag}." }));
        await Created(await manager.PostAsJsonAsync($"/tickets/{ticketId}/messages", new { body = $"Vamos olhar {tag}." }));

        var fileId = await IdOf(await manager.PostAsync("/finance/files", Form("file", $"nota-{tag}.pdf", Pdf(tag))));
        var entryId = await IdOf(await manager.PostAsJsonAsync("/finance/entries",
            new { date = today, description = $"Luz {tag}", category = "Utilities", amountCents = 12_345, supplier = $"CEEE {tag}", receiptFileId = fileId }));
        var procurementId = await IdOf(await manager.PostAsJsonAsync("/finance/procurements", new { title = $"Pintura {tag}", description = $"Fachada {tag}." }));
        var quoteId = (await Created(await manager.PostAsJsonAsync($"/finance/procurements/{procurementId}/quotes",
            new { supplier = $"Pintor {tag}", amountCents = 900_000, notes = tag, fileId }))).GetProperty("quotes")[0].GetProperty("id").GetGuid();
        var (findingKey, findingMonth) = ("", today.AddDays(1 - today.Day).AddMonths(-1).ToString("yyyy-MM", System.Globalization.CultureInfo.InvariantCulture));
        if (full)
        {
            await Created(await manager.PostAsync("/finance/imports", Form("file", $"extrato-{tag}.xlsx", Statement(today, tag, 8_412.37m))));
            var summary = await manager.GetFromJsonAsync<JsonElement>($"/finance/summary?month={findingMonth}");
            findingKey = summary.GetProperty("findings").EnumerateArray().First().GetProperty("key").GetString()!;
            await Ok(await manager.PutAsJsonAsync($"/finance/findings/{findingKey}", new { month = findingMonth, verdict = "Problem", note = tag }));
        }

        var area = await Created(await manager.PostAsJsonAsync("/building/areas",
            new { name = $"Salão {tag}", hours = tag, rules = tag, booking = new { mode = "Team", period = "Day", notes = tag } }));
        var areaId = area.GetProperty("id").GetGuid();
        var photoId = (await Ok(await manager.PostAsync($"/building/areas/{areaId}/photos", Form("files", $"salao-{tag}.png", Picture(tag)))))
            .GetProperty("photos")[0].GetProperty("id").GetGuid();
        var reservationId = await IdOf(await resident.PostAsJsonAsync("/building/reservations", new { areaId, date = today.AddDays(20), note = $"Festa {tag}" }));
        var drawId = await IdOf(await manager.PostAsJsonAsync("/building/draws", new { areaId, date = today.AddDays(45), title = $"Sorteio {tag}" }));
        await Ok(await manager.PutAsJsonAsync($"/building/areas/{areaId}/closure",
            new { reason = $"Obra {tag}", firstDay = today.AddDays(60), lastDay = today.AddDays(61), bookings = Array.Empty<Guid>() }));
        var documentId = await IdOf(await manager.PostAsync("/building/documents",
            Form("file", $"ata-{tag}.pdf", Pdf(tag), ("title", $"Ata {tag}"), ("category", "Minutes"))));
        var infoId = await IdOf(await manager.PostAsJsonAsync("/building/info", new { title = $"Portaria {tag}", text = $"Ramal {tag}" }));
        await Ok(await manager.PutAsJsonAsync("/building/info/topics/internet", new { title = "Internet", text = $"Rede {tag}" }));
        var notice = await Created(await Notices.PublishAsync(manager, $"Aviso {tag}", $"Texto {tag}", ($"aviso-{tag}.pdf", Pdf(tag))));
        var obligationId = await IdOf(await manager.PostAsJsonAsync("/building/obligations",
            new { title = $"Extintores {tag}", category = "Inspection", dueDate = today.AddDays(30), recurrenceMonths = 12, notes = tag }));
        var completionId = (await Ok(await manager.PutAsJsonAsync($"/building/obligations/{obligationId}/completion", new { company = "Empresa Modelo", doneOn = today, note = tag, documentId })))
            .GetProperty("completions")[0].GetProperty("id").GetGuid();
        var poll = await Created(await manager.PostAsJsonAsync("/building/polls",
            new { question = $"Pintar {tag}?", explanation = tag, options = new[] { $"Sim {tag}", $"Não {tag}" }, ownersOnly = false, lastDay = today.AddDays(7) }));
        var pollId = poll.GetProperty("id").GetGuid();
        var optionId = poll.GetProperty("options")[0].GetProperty("id").GetGuid();
        await Ok(await resident.PutAsJsonAsync($"/building/polls/{pollId}/vote", new { optionId }));

        var contract = await Ok(await manager.PutAsJsonAsync("/service/contract", new { custom = new[] { new { text = $"Limpeza {tag}" } } }));
        var commitmentId = contract.GetProperty("custom")[0].GetProperty("id").GetGuid();
        await Ok(await manager.PutAsJsonAsync($"/service/commitments/{commitmentId}/marks/{today:yyyy-MM}", new { kept = true }));
        var surveyId = Guid.Empty;
        if (full)
        {
            surveyId = await IdOf(await manager.PostAsJsonAsync("/service/surveys", new { title = $"Pesquisa {tag}" }));
            await Ok(await resident.PutAsJsonAsync($"/service/surveys/{surveyId}/answer", new { score = 2, comment = $"Demora {tag}" }));
        }

        var visitId = await IdOf(await manager.PostAsJsonAsync("/service/visits", new { date = today, notes = $"Visita {tag}" }));
        var visitPhotoId = await IdOf(await manager.PostAsync($"/service/visits/{visitId}/photos", Form("file", $"visita-{tag}.png", Picture(tag))));
        await Ok(await manager.PutAsJsonAsync("/service/brand", new { name = $"Gestão {tag}" }));
        var logoId = (await Ok(await manager.PostAsync("/service/brand/logo", Form("file", $"marca-{tag}.png", Picture(tag))))).GetProperty("logo").GetProperty("id").GetGuid();

        var (attachmentId, messageId) = await SeedAsync(api, condoId, ticketId, residentId, tag);
        var deviceId = await RememberDeviceAsync(api, condoId, managerId, managerEmail, tag);

        return new Condo(new CondoIds
        {
            Today = today, Condo = condoId, Manager = managerId, Resident = residentId, ResidentEmail = residentEmail, Unit = unitId, Ticket = ticketId,
            Employee = employeeId,
            TicketAttachment = attachmentId, File = fileId, Entry = entryId, Procurement = procurementId, Quote = quoteId,
            FindingKey = findingKey, FindingMonth = findingMonth, Area = areaId, AreaPhoto = photoId, Reservation = reservationId, Draw = drawId,
            Document = documentId, Info = infoId, Notice = notice.GetProperty("id").GetGuid(),
            NoticeAttachment = notice.GetProperty("attachments")[0].GetProperty("id").GetGuid(), Obligation = obligationId, Completion = completionId, Poll = pollId,
            PollOption = optionId, Commitment = commitmentId, Survey = surveyId, Visit = visitId, VisitPhoto = visitPhotoId, Logo = logoId, ChatMessage = messageId,
            Device = deviceId,
        }, manager, resident, tag);
    }

    /// <summary>
    ///     Adds a device the manager chose to remember, as signing in with that choice does.
    /// </summary>
    private static async Task<Guid> RememberDeviceAsync(ApiFixture api, Guid condoId, Guid managerId, string managerEmail, string tag)
    {
        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var (device, _) = Sindico.Identity.Domain.RememberedDevice.Remember(condoId, managerId, managerEmail, $"Chrome {tag}", api.Clock.GetUtcNow());
        db.Add(device);
        await db.SaveChangesAsync();
        return device.Id;
    }

    /// <summary>
    ///     Adds what only the WhatsApp conversation creates: a file on a request and a conversation with a file.
    /// </summary>
    private static async Task<(Guid Attachment, Guid Message)> SeedAsync(ApiFixture api, Guid condoId, Guid ticketId, Guid residentId, string tag)
    {
        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var store = scope.ServiceProvider.GetRequiredService<IFileStore>();
        var now = api.Clock.GetUtcNow();
        var picture = Picture(tag);

        var attachment = new Sindico.Tickets.Domain.TicketAttachment(Guid.CreateVersion7(), ticketId, residentId, $"foto-{tag}.png", "image/png", picture.Length, now);
        await store.SaveAsync(FileRules.StorageKey(condoId, attachment.Id), new MemoryStream(picture), CancellationToken.None);
        var key = FileRules.StorageKey(condoId, Guid.CreateVersion7());
        await store.SaveAsync(key, new MemoryStream(picture), CancellationToken.None);
        var asked = new Sindico.Conversation.Domain.ChatMessage(residentId, true, $"Fotos do salão {tag}?", 0, now);
        var sent = new Sindico.Conversation.Domain.ChatMessage(
            residentId, false, $"Salão {tag}", 0, now.AddSeconds(1), file: new Sindico.Common.Conversation.ChatFile(key, $"salao-{tag}.png", "image/png"));
        db.AddRange(attachment, asked, sent);
        await db.SaveChangesAsync();
        return (attachment.Id, sent.Id);
    }

    private static async Task<JsonElement> Ok(HttpResponseMessage response) => await Expect(response, HttpStatusCode.OK);

    private static async Task<JsonElement> Created(HttpResponseMessage response) => await Expect(response, HttpStatusCode.Created);

    private static async Task<Guid> IdOf(HttpResponseMessage response) => (await Created(response)).GetProperty("id").GetGuid();

    private static async Task<JsonElement> Expect(HttpResponseMessage response, HttpStatusCode status)
    {
        var text = await response.Content.ReadAsStringAsync();
        if (response.StatusCode != status && !(status == HttpStatusCode.OK && response.StatusCode == HttpStatusCode.NoContent))
            throw new InvalidOperationException($"{response.RequestMessage!.Method} {response.RequestMessage.RequestUri} answered {(int)response.StatusCode}: {text}");
        return text.Length == 0 ? default : JsonDocument.Parse(text).RootElement.Clone();
    }
}
