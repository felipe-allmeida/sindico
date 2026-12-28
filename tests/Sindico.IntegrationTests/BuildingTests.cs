using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Sindico.Identity.Domain;

namespace Sindico.IntegrationTests;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class BuildingTests(ApiFixture api)
{
    private static readonly byte[] Pdf = Encoding.ASCII.GetBytes("%PDF-1.7\nfake document for tests\n%%EOF");

    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";
    private DateOnly Today => api.Today;
    private static string Iso(DateOnly date) => date.ToString("yyyy-MM-dd");

    private async Task<(HttpClient Manager, HttpClient Resident)> NewCondoAsync()
    {
        var (managerEmail, residentEmail) = (Mail("sindico"), Mail("morador"));
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Prédio", managerEmail);
        await api.AddMemberAsync(condoId, residentEmail, Role.Resident);
        return (await api.LoginAsync(managerEmail), await api.LoginAsync(residentEmail));
    }

    private static async Task<HttpResponseMessage> UploadAsync(HttpClient client, byte[] bytes, string? title = "Ata de março", string category = "Minutes", string name = "ata.pdf")
    {
        var part = new ByteArrayContent(bytes);
        part.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        using var form = new MultipartFormDataContent { { part, "file", name }, { new StringContent(category), "category" } };
        if (title is not null) form.Add(new StringContent(title), "title");
        return await client.PostAsync("/building/documents", form);
    }

    private static async Task<Guid> IdOf(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    private static async Task<string?> CodeOf(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString();

    private static Task<HttpResponseMessage> ObligationAsync(HttpClient client, string title, DateOnly due, int recurrence = 12) =>
        client.PostAsJsonAsync("/building/obligations", new { title, category = "Inspection", dueDate = Iso(due), recurrenceMonths = recurrence, notes = "" });

    [Fact]
    public async Task The_calendar_shows_what_is_overdue_and_doing_it_with_the_proof_schedules_the_next_one()
    {
        var (manager, resident) = await NewCondoAsync();
        var elevator = await IdOf(await ObligationAsync(manager, "Laudo do elevador", Today.AddDays(-10)));
        await ObligationAsync(manager, "Seguro do prédio", Today.AddDays(20));
        await ObligationAsync(manager, "Limpeza da caixa d'água", Today.AddDays(120), 6);
        var once = await IdOf(await ObligationAsync(manager, "Assembleia de eleição", Today.AddDays(5), 0));

        var before = await resident.GetFromJsonAsync<JsonElement>("/building/obligations");
        var documentId = await IdOf(await UploadAsync(manager, Pdf, "Laudo do elevador 2026", "Reports", "laudo.pdf"));
        var done = await manager.PutAsJsonAsync($"/building/obligations/{elevator}/completion", new { company = "Empresa Modelo", doneOn = Iso(Today.AddDays(-1)), note = "Sem ressalvas.", documentId });
        var doneOnce = await manager.PutAsJsonAsync($"/building/obligations/{once}/completion", new { company = "Empresa Modelo", doneOn = Iso(Today) });
        var again = await manager.PutAsJsonAsync($"/building/obligations/{once}/completion", new { company = "Empresa Modelo", doneOn = Iso(Today) });
        var after = await resident.GetFromJsonAsync<JsonElement>("/building/obligations");

        Assert.Equal((4, 1, 2), (before.GetProperty("open").GetInt32(), before.GetProperty("overdue").GetInt32(), before.GetProperty("dueSoon").GetInt32()));
        Assert.Equal(["Laudo do elevador", "Assembleia de eleição", "Seguro do prédio", "Limpeza da caixa d'água"], before.GetProperty("items").EnumerateArray().Select(o => o.GetProperty("title").GetString()));
        Assert.Equal(["Overdue", "DueSoon", "DueSoon", "Ok"], before.GetProperty("items").EnumerateArray().Select(o => o.GetProperty("state").GetString()));
        Assert.Equal(HttpStatusCode.OK, done.StatusCode);
        Assert.Equal(HttpStatusCode.OK, doneOnce.StatusCode);
        Assert.Equal((HttpStatusCode.Conflict, "building.obligation_closed"), (again.StatusCode, await CodeOf(again)));
        Assert.Equal((3, 0, 1), (after.GetProperty("open").GetInt32(), after.GetProperty("overdue").GetInt32(), after.GetProperty("dueSoon").GetInt32()));
        var items = after.GetProperty("items").EnumerateArray().ToList();
        Assert.Equal("Closed", items[^1].GetProperty("state").GetString());
        var renewed = items.Single(o => o.GetProperty("id").GetGuid() == elevator);
        Assert.Equal((Iso(Today.AddDays(-1).AddMonths(12)), Iso(Today.AddDays(-1)), "Ok"), (renewed.GetProperty("dueDate").GetString(), renewed.GetProperty("lastDoneOn").GetString(), renewed.GetProperty("state").GetString()));
        var completion = Assert.Single(renewed.GetProperty("completions").EnumerateArray());
        Assert.Equal((false, "Sem ressalvas.", documentId, Iso(Today.AddDays(-10))), (completion.GetProperty("onTime").GetBoolean(), completion.GetProperty("note").GetString(), completion.GetProperty("documentId").GetGuid(), completion.GetProperty("dueDate").GetString()));
    }

    [Fact]
    public async Task A_record_says_who_did_the_service_and_names_who_recorded_it_only_to_the_team()
    {
        var (manager, resident) = await NewCondoAsync();
        var id = await IdOf(await ObligationAsync(manager, "Manutenção dos elevadores", Today, 1));
        var documentId = await IdOf(await UploadAsync(manager, Pdf, "Relatório da visita", "Reports", "relatorio.pdf"));

        var noCompany = await manager.PutAsJsonAsync($"/building/obligations/{id}/completion", new { doneOn = Iso(Today) });
        var longCompany = await manager.PutAsJsonAsync($"/building/obligations/{id}/completion", new { doneOn = Iso(Today), company = new string('x', 121) });
        var done = await manager.PutAsJsonAsync($"/building/obligations/{id}/completion", new { doneOn = Iso(Today), company = " Elevadores Modelo ", documentId });
        var again = await manager.PutAsJsonAsync($"/building/obligations/{id}/completion", new { doneOn = Iso(Today), company = "Elevadores Modelo" });
        static JsonElement[] Records(JsonElement list, Guid id) =>
            [.. list.GetProperty("items").EnumerateArray().Single(o => o.GetProperty("id").GetGuid() == id).GetProperty("completions").EnumerateArray()];
        var team = Records(await manager.GetFromJsonAsync<JsonElement>("/building/obligations"), id);
        var neighbour = Records(await resident.GetFromJsonAsync<JsonElement>("/building/obligations"), id);
        var removed = await manager.PutAsJsonAsync($"/building/documents/{documentId}/remove", new { });
        var after = Records(await manager.GetFromJsonAsync<JsonElement>("/building/obligations"), id);

        Assert.Equal((HttpStatusCode.BadRequest, "building.company_required"), (noCompany.StatusCode, await CodeOf(noCompany)));
        Assert.Equal((HttpStatusCode.BadRequest, "building.company_too_long"), (longCompany.StatusCode, await CodeOf(longCompany)));
        Assert.Equal((HttpStatusCode.OK, HttpStatusCode.OK, HttpStatusCode.NoContent), (done.StatusCode, again.StatusCode, removed.StatusCode));
        var answered = (await done.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("completions")[0];
        Assert.Equal(("Elevadores Modelo", "relatorio.pdf", "Dono"),
            (answered.GetProperty("company").GetString(), answered.GetProperty("fileName").GetString(), answered.GetProperty("recordedBy").GetString()));
        var withProof = team.Single(c => c.GetProperty("documentId").ValueKind != JsonValueKind.Null);
        var withoutProof = team.Single(c => c.GetProperty("documentId").ValueKind == JsonValueKind.Null);
        Assert.Equal(("Elevadores Modelo", documentId, "relatorio.pdf", "Dono"),
            (withProof.GetProperty("company").GetString(), withProof.GetProperty("documentId").GetGuid(), withProof.GetProperty("fileName").GetString(), withProof.GetProperty("recordedBy").GetString()));
        Assert.Equal((JsonValueKind.Null, "Dono"), (withoutProof.GetProperty("fileName").ValueKind, withoutProof.GetProperty("recordedBy").GetString()));
        Assert.All(neighbour, c => Assert.Equal(JsonValueKind.Null, c.GetProperty("recordedBy").ValueKind));
        Assert.All(neighbour, c => Assert.Equal("Elevadores Modelo", c.GetProperty("company").GetString()));
        Assert.Contains(neighbour, c => c.GetProperty("fileName").GetString() == "relatorio.pdf");
        Assert.All(after, c => Assert.Equal((JsonValueKind.Null, JsonValueKind.Null), (c.GetProperty("documentId").ValueKind, c.GetProperty("fileName").ValueKind)));
    }

    [Fact]
    public async Task A_deadline_is_corrected_by_the_team_while_open_and_dated_and_its_history_stays_as_recorded()
    {
        var (manager, resident) = await NewCondoAsync();
        var id = await IdOf(await ObligationAsync(manager, "Laudo do elevado", Today.AddDays(-10)));
        var late = await manager.PutAsJsonAsync($"/building/obligations/{id}/completion", new { doneOn = Iso(Today.AddDays(-2)), company = "Elevadores Modelo", note = "Sem ressalvas." });
        var nextDue = Today.AddDays(-2).AddMonths(12);
        object Body(string title = "Laudo do elevador", string category = "Maintenance", int recurrence = 6, int leadDays = 15) =>
            new { title, category, dueDate = Iso(Today.AddDays(40)), recurrenceMonths = recurrence, notes = "Dois elevadores.", leadDays };

        var byResident = await resident.PutAsJsonAsync($"/building/obligations/{id}", Body());
        var noTitle = await manager.PutAsJsonAsync($"/building/obligations/{id}", Body(title: " "));
        var badCategory = await manager.PutAsJsonAsync($"/building/obligations/{id}", Body(category: "Taxes"));
        var badRecurrence = await manager.PutAsJsonAsync($"/building/obligations/{id}", Body(recurrence: 5));
        var badLead = await manager.PutAsJsonAsync($"/building/obligations/{id}", Body(leadDays: 181));
        var noDate = await manager.PutAsJsonAsync($"/building/obligations/{id}", new { title = "x", category = "Inspection", recurrenceMonths = 12 });
        var unknown = await manager.PutAsJsonAsync($"/building/obligations/{Guid.NewGuid()}", Body());
        var untouched = (await manager.GetFromJsonAsync<JsonElement>("/building/obligations")).GetProperty("items").EnumerateArray().Single(o => o.GetProperty("id").GetGuid() == id);
        var corrected = await manager.PutAsJsonAsync($"/building/obligations/{id}", Body());

        Assert.Equal(HttpStatusCode.OK, late.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, byResident.StatusCode);
        Assert.Equal((HttpStatusCode.BadRequest, "building.title_required"), (noTitle.StatusCode, await CodeOf(noTitle)));
        Assert.Equal((HttpStatusCode.BadRequest, "building.invalid_category"), (badCategory.StatusCode, await CodeOf(badCategory)));
        Assert.Equal((HttpStatusCode.BadRequest, "building.invalid_recurrence"), (badRecurrence.StatusCode, await CodeOf(badRecurrence)));
        Assert.Equal((HttpStatusCode.BadRequest, "building.invalid_lead_days"), (badLead.StatusCode, await CodeOf(badLead)));
        Assert.Equal((HttpStatusCode.BadRequest, "building.invalid_date"), (noDate.StatusCode, await CodeOf(noDate)));
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        Assert.Equal(("Laudo do elevado", Iso(nextDue)), (untouched.GetProperty("title").GetString(), untouched.GetProperty("dueDate").GetString()));

        Assert.Equal(HttpStatusCode.OK, corrected.StatusCode);
        var now = await corrected.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(("Laudo do elevador", "Maintenance", Iso(Today.AddDays(40)), 6, 15, "Dois elevadores.", "Ok", Iso(Today.AddDays(-2))),
            (now.GetProperty("title").GetString(), now.GetProperty("category").GetString(), now.GetProperty("dueDate").GetString(), now.GetProperty("recurrenceMonths").GetInt32(),
                now.GetProperty("leadDays").GetInt32(), now.GetProperty("notes").GetString(), now.GetProperty("state").GetString(), now.GetProperty("lastDoneOn").GetString()));
        var record = Assert.Single(now.GetProperty("completions").EnumerateArray());
        Assert.Equal((Iso(Today.AddDays(-2)), Iso(Today.AddDays(-10)), false, "Elevadores Modelo", "Sem ressalvas.", "Dono"),
            (record.GetProperty("doneOn").GetString(), record.GetProperty("dueDate").GetString(), record.GetProperty("onTime").GetBoolean(), record.GetProperty("company").GetString(),
                record.GetProperty("note").GetString(), record.GetProperty("recordedBy").GetString()));

        var changes = (await manager.GetFromJsonAsync<JsonElement>("/audit/changes?pageSize=100&entity=Obligation")).GetProperty("items").EnumerateArray()
            .Where(c => c.GetProperty("action").GetString() == "Modified").ToList();
        var fields = changes.SelectMany(c => c.GetProperty("fields").EnumerateArray())
            .Select(f => (f.GetProperty("field").GetString(), f.GetProperty("before").ToString(), f.GetProperty("after").ToString())).ToList();
        Assert.Contains(("Title", "Laudo do elevado", "Laudo do elevador"), fields);
        Assert.Contains(("LeadDays", "30", "15"), fields);
        Assert.Contains(("RecurrenceMonths", "12", "6"), fields);
        Assert.Contains(fields, f => f.Item1 == "DueDate" && f.Item2 != f.Item3);
    }

    [Fact]
    public async Task A_closed_deadline_and_one_with_no_date_are_not_corrected()
    {
        var (manager, _) = await NewCondoAsync();
        var once = await IdOf(await ObligationAsync(manager, "Laudo da fachada", Today.AddDays(5), 0));
        var cancelled = await IdOf(await ObligationAsync(manager, "Gerador", Today.AddDays(5)));
        var added = await manager.PostAsJsonAsync("/building/obligations/catalog", new { keys = new[] { "grease-trap" } });
        var pending = (await added.Content.ReadFromJsonAsync<JsonElement>())[0].GetProperty("id").GetGuid();
        await manager.PutAsJsonAsync($"/building/obligations/{once}/completion", new { doneOn = Iso(Today), company = "Engenharia Modelo" });
        await manager.PutAsJsonAsync($"/building/obligations/{cancelled}/cancel", new { reason = "Gerador vendido." });
        var body = new { title = "Outro nome", category = "Inspection", dueDate = Iso(Today.AddDays(40)), recurrenceMonths = 12, notes = "" };

        var done = await manager.PutAsJsonAsync($"/building/obligations/{once}", body);
        var closed = await manager.PutAsJsonAsync($"/building/obligations/{cancelled}", body);
        var undated = await manager.PutAsJsonAsync($"/building/obligations/{pending}", body);
        var dated = await manager.PutAsJsonAsync($"/building/obligations/{pending}/due-date", new { dueDate = Iso(Today.AddDays(10)) });
        var then = await manager.PutAsJsonAsync($"/building/obligations/{pending}", body);

        Assert.Equal((HttpStatusCode.Conflict, "building.obligation_closed"), (done.StatusCode, await CodeOf(done)));
        Assert.Equal((HttpStatusCode.Conflict, "building.obligation_closed"), (closed.StatusCode, await CodeOf(closed)));
        Assert.Equal((HttpStatusCode.Conflict, "building.obligation_not_dated"), (undated.StatusCode, await CodeOf(undated)));
        Assert.Equal((HttpStatusCode.OK, HttpStatusCode.OK), (dated.StatusCode, then.StatusCode));
        var items = (await manager.GetFromJsonAsync<JsonElement>("/building/obligations")).GetProperty("items").EnumerateArray().ToList();
        Assert.Equal(["Gerador", "Laudo da fachada", "Outro nome"], items.Select(o => o.GetProperty("title").GetString()).Order(StringComparer.Ordinal));
    }

    [Fact]
    public async Task A_record_left_without_proof_takes_one_from_the_team_and_only_one()
    {
        var (manager, resident) = await NewCondoAsync();
        var id = await IdOf(await ObligationAsync(manager, "Manutenção dos elevadores", Today, 1));
        var other = await IdOf(await ObligationAsync(manager, "Recarga dos extintores", Today));
        var done = await manager.PutAsJsonAsync($"/building/obligations/{id}/completion", new { doneOn = Iso(Today), company = "Elevadores Modelo", note = "Troca de cabo." });
        var completionId = (await done.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("completions")[0].GetProperty("id").GetGuid();
        var first = await IdOf(await UploadAsync(manager, Pdf, "Relatório da visita", "Reports", "relatorio.pdf"));
        var second = await IdOf(await UploadAsync(manager, Pdf, "Outro relatório", "Reports", "outro.pdf"));
        var path = $"/building/obligations/{id}/completions/{completionId}/proof";

        var byResident = await resident.PutAsJsonAsync(path, new { documentId = first });
        var noDocument = await manager.PutAsJsonAsync(path, new { });
        var unknownDocument = await manager.PutAsJsonAsync(path, new { documentId = Guid.NewGuid() });
        var unknownRecord = await manager.PutAsJsonAsync($"/building/obligations/{id}/completions/{Guid.NewGuid()}/proof", new { documentId = first });
        var otherDeadline = await manager.PutAsJsonAsync($"/building/obligations/{other}/completions/{completionId}/proof", new { documentId = first });
        var attached = await manager.PutAsJsonAsync(path, new { documentId = first });
        var again = await manager.PutAsJsonAsync(path, new { documentId = second });
        var removed = await manager.PutAsJsonAsync($"/building/documents/{first}/remove", new { });
        var replaced = await manager.PutAsJsonAsync(path, new { documentId = second });

        Assert.Equal(HttpStatusCode.Forbidden, byResident.StatusCode);
        Assert.Equal((HttpStatusCode.NotFound, "building.document_not_found"), (noDocument.StatusCode, await CodeOf(noDocument)));
        Assert.Equal((HttpStatusCode.NotFound, "building.document_not_found"), (unknownDocument.StatusCode, await CodeOf(unknownDocument)));
        Assert.Equal((HttpStatusCode.NotFound, "building.completion_not_found"), (unknownRecord.StatusCode, await CodeOf(unknownRecord)));
        Assert.Equal((HttpStatusCode.NotFound, "building.completion_not_found"), (otherDeadline.StatusCode, await CodeOf(otherDeadline)));
        Assert.Equal(HttpStatusCode.OK, attached.StatusCode);
        var record = (await attached.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("completions")[0];
        Assert.Equal((first, "relatorio.pdf", Iso(Today), "Elevadores Modelo", "Troca de cabo.", true),
            (record.GetProperty("documentId").GetGuid(), record.GetProperty("fileName").GetString(), record.GetProperty("doneOn").GetString(), record.GetProperty("company").GetString(),
                record.GetProperty("note").GetString(), record.GetProperty("onTime").GetBoolean()));
        Assert.Equal((HttpStatusCode.Conflict, "building.completion_has_proof"), (again.StatusCode, await CodeOf(again)));
        Assert.Equal((HttpStatusCode.NoContent, HttpStatusCode.OK), (removed.StatusCode, replaced.StatusCode));
        Assert.Equal(second, (await replaced.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("completions")[0].GetProperty("documentId").GetGuid());
    }

    [Fact]
    public async Task An_obligation_is_cancelled_with_a_reason_and_bad_requests_are_refused()
    {
        var (manager, _) = await NewCondoAsync();
        var id = await IdOf(await ObligationAsync(manager, "Laudo do para-raios", Today.AddDays(-3)));

        var badRecurrence = await ObligationAsync(manager, "x", Today, 5);
        var future = await manager.PutAsJsonAsync($"/building/obligations/{id}/completion", new { company = "Empresa Modelo", doneOn = Iso(Today.AddDays(1)) });
        var unknownDocument = await manager.PutAsJsonAsync($"/building/obligations/{id}/completion", new { company = "Empresa Modelo", doneOn = Iso(Today), documentId = Guid.NewGuid() });
        var noReason = await manager.PutAsJsonAsync($"/building/obligations/{id}/cancel", new { reason = "" });
        var cancelled = await manager.PutAsJsonAsync($"/building/obligations/{id}/cancel", new { reason = "Para-raios retirado na reforma." });
        var unknown = await manager.PutAsJsonAsync($"/building/obligations/{Guid.NewGuid()}/cancel", new { reason = "x" });
        var list = await manager.GetFromJsonAsync<JsonElement>("/building/obligations");

        Assert.Equal((HttpStatusCode.BadRequest, "building.invalid_recurrence"), (badRecurrence.StatusCode, await CodeOf(badRecurrence)));
        Assert.Equal((HttpStatusCode.BadRequest, "building.date_in_future"), (future.StatusCode, await CodeOf(future)));
        Assert.Equal((HttpStatusCode.NotFound, "building.document_not_found"), (unknownDocument.StatusCode, await CodeOf(unknownDocument)));
        Assert.Equal((HttpStatusCode.BadRequest, "building.reason_required"), (noReason.StatusCode, await CodeOf(noReason)));
        Assert.Equal(HttpStatusCode.OK, cancelled.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        Assert.Equal((0, 0), (list.GetProperty("open").GetInt32(), list.GetProperty("overdue").GetInt32()));
        Assert.Equal("Para-raios retirado na reforma.", list.GetProperty("items")[0].GetProperty("cancelReason").GetString());
    }

    [Fact]
    public async Task Notices_are_read_by_everyone_and_a_withdrawn_one_leaves_the_list()
    {
        var (manager, resident) = await NewCondoAsync();
        var first = await IdOf(await Notices.PublishAsync(manager, "Falta de água", "Quinta, das 9h às 12h."));
        await Notices.PublishAsync(manager, "Dedetização", "Sábado de manhã.");

        var empty = await Notices.PublishAsync(manager, "x", " ");
        var listed = await resident.GetFromJsonAsync<JsonElement>("/building/notices");
        var withdrawn = await manager.PutAsync($"/building/notices/{first}/withdraw", null);
        var twice = await manager.PutAsync($"/building/notices/{first}/withdraw", null);
        var after = await resident.GetFromJsonAsync<JsonElement>("/building/notices");

        Assert.Equal((HttpStatusCode.BadRequest, "building.body_required"), (empty.StatusCode, await CodeOf(empty)));
        Assert.Equal(["Dedetização", "Falta de água"], listed.EnumerateArray().Select(n => n.GetProperty("title").GetString()));
        Assert.Equal("Quinta, das 9h às 12h.", listed[1].GetProperty("body").GetString());
        Assert.Equal(HttpStatusCode.NoContent, withdrawn.StatusCode);
        Assert.Equal((HttpStatusCode.Conflict, "building.notice_withdrawn"), (twice.StatusCode, await CodeOf(twice)));
        Assert.Equal("Dedetização", Assert.Single(after.EnumerateArray()).GetProperty("title").GetString());
    }

    [Fact]
    public async Task Documents_are_downloaded_by_every_resident_until_they_are_removed()
    {
        var (manager, resident) = await NewCondoAsync();
        var id = await IdOf(await UploadAsync(manager, Pdf, "Convenção do condomínio", "Rules", @"C:\docs\convencao.pdf"));

        var listed = await resident.GetFromJsonAsync<JsonElement>("/building/documents");
        var download = await resident.GetAsync($"/building/documents/{id}/file");
        var bytes = await download.Content.ReadAsByteArrayAsync();
        var notADocument = await UploadAsync(manager, Encoding.ASCII.GetBytes("<html><script>alert(1)</script>"));
        var noTitle = await UploadAsync(manager, Pdf, title: null);
        var badCategory = await UploadAsync(manager, Pdf, category: "Party");
        var removed = await manager.PutAsync($"/building/documents/{id}/remove", null);
        var twice = await manager.PutAsync($"/building/documents/{id}/remove", null);
        var gone = await resident.GetAsync($"/building/documents/{id}/file");
        var after = await resident.GetFromJsonAsync<JsonElement>("/building/documents");

        var document = Assert.Single(listed.EnumerateArray());
        Assert.Equal(("Convenção do condomínio", "Rules", "convencao.pdf", "application/pdf", (long)Pdf.Length), (document.GetProperty("title").GetString(), document.GetProperty("category").GetString(), document.GetProperty("fileName").GetString(), document.GetProperty("contentType").GetString(), document.GetProperty("size").GetInt64()));
        Assert.Equal(HttpStatusCode.OK, download.StatusCode);
        Assert.Equal(Pdf, bytes);
        Assert.Equal("application/pdf", download.Content.Headers.ContentType!.MediaType);
        Assert.Equal("nosniff", download.Headers.GetValues("X-Content-Type-Options").Single());
        Assert.Equal((HttpStatusCode.BadRequest, "building.file_type_not_allowed"), (notADocument.StatusCode, await CodeOf(notADocument)));
        Assert.Equal((HttpStatusCode.BadRequest, "building.title_required"), (noTitle.StatusCode, await CodeOf(noTitle)));
        Assert.Equal((HttpStatusCode.BadRequest, "building.invalid_category"), (badCategory.StatusCode, await CodeOf(badCategory)));
        Assert.Equal(HttpStatusCode.NoContent, removed.StatusCode);
        Assert.Equal((HttpStatusCode.Conflict, "building.document_removed"), (twice.StatusCode, await CodeOf(twice)));
        Assert.Equal(HttpStatusCode.NotFound, gone.StatusCode);
        Assert.Empty(after.EnumerateArray());
    }

    [Fact]
    public async Task Residents_read_everything_and_change_nothing_and_another_condo_sees_nothing()
    {
        var (manager, resident) = await NewCondoAsync();
        var (other, _) = await NewCondoAsync();
        var obligation = await IdOf(await ObligationAsync(manager, "Seguro", Today));
        var notice = await IdOf(await Notices.PublishAsync(manager, "Aviso", "Texto."));
        var document = await IdOf(await UploadAsync(manager, Pdf));

        Assert.Equal(HttpStatusCode.Forbidden, (await ObligationAsync(resident, "x", Today)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.PutAsJsonAsync($"/building/obligations/{obligation}/completion", new { company = "Empresa Modelo", doneOn = Iso(Today) })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.PutAsJsonAsync($"/building/obligations/{obligation}/cancel", new { reason = "x" })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await Notices.PublishAsync(resident, "x", "x")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.PutAsync($"/building/notices/{notice}/withdraw", null)).StatusCode);
        var waiting = await IdOf(await Notices.ScheduleAsync(manager, "Agendado", "Texto.", api.Clock.GetUtcNow().AddDays(200)));
        Assert.Equal(HttpStatusCode.Forbidden, (await Notices.ScheduleAsync(resident, "x", "x", api.Clock.GetUtcNow().AddDays(200))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await Notices.EditAsync(resident, waiting, "x", "x", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.PutAsync($"/building/notices/{waiting}/send-now", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.PutAsync($"/building/notices/{waiting}/cancel", null)).StatusCode);
        Assert.Equal(["Aviso"], (await resident.GetFromJsonAsync<JsonElement>("/building/notices?scheduled=true")).EnumerateArray().Select(n => n.GetProperty("title").GetString()));
        Assert.Equal(HttpStatusCode.Forbidden, (await UploadAsync(resident, Pdf)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.PutAsync($"/building/documents/{document}/remove", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonymous().GetAsync("/building/notices")).StatusCode);

        Assert.Equal(0, (await other.GetFromJsonAsync<JsonElement>("/building/obligations")).GetProperty("items").GetArrayLength());
        Assert.Empty((await other.GetFromJsonAsync<JsonElement>("/building/notices")).EnumerateArray());
        Assert.Empty((await other.GetFromJsonAsync<JsonElement>("/building/documents")).EnumerateArray());
        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"/building/documents/{document}/file")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.PutAsync($"/building/documents/{document}/remove", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.PutAsync($"/building/notices/{notice}/withdraw", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await Notices.EditAsync(other, waiting, "x", "x", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.PutAsync($"/building/notices/{waiting}/send-now", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.PutAsync($"/building/notices/{waiting}/cancel", null)).StatusCode);
        Assert.Empty((await other.GetFromJsonAsync<JsonElement>("/building/notices?scheduled=true")).EnumerateArray());
        Assert.Equal(["Agendado", "Aviso"], (await manager.GetFromJsonAsync<JsonElement>("/building/notices?scheduled=true")).EnumerateArray().Select(n => n.GetProperty("title").GetString()));
        Assert.Equal(HttpStatusCode.NotFound, (await other.PutAsJsonAsync($"/building/obligations/{obligation}/cancel", new { reason = "x" })).StatusCode);
        // A document of another condo cannot be given as the proof of an obligation.
        var theirs = await IdOf(await ObligationAsync(other, "Seguro", Today));
        var stolen = await other.PutAsJsonAsync($"/building/obligations/{theirs}/completion", new { company = "Empresa Modelo", doneOn = Iso(Today), documentId = document });
        Assert.Equal((HttpStatusCode.NotFound, "building.document_not_found"), (stolen.StatusCode, await CodeOf(stolen)));
    }
}
