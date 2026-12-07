using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Sindico.Identity.Domain;

namespace Sindico.IntegrationTests;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class ServiceTests(ApiFixture api)
{
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3, 4, 5, 6, 7, 8];

    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";
    private static DateOnly Today => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(-3));
    private static DateOnly Monday => Today.AddDays(-(((int)Today.DayOfWeek + 6) % 7));
    private static string Iso(DateOnly date) => date.ToString("yyyy-MM-dd");
    private static string MonthOf(DateOnly date) => date.ToString("yyyy-MM");

    private async Task<(HttpClient Manager, HttpClient Resident, Guid CondoId)> NewCondoAsync()
    {
        var (managerEmail, residentEmail) = (Mail("sindico"), Mail("morador"));
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Serviço", managerEmail);
        await api.AddMemberAsync(condoId, residentEmail, Role.Resident);
        return (await api.LoginAsync(managerEmail), await api.LoginAsync(residentEmail), condoId);
    }

    private async Task<HttpClient> NewResidentAsync(Guid condoId)
    {
        var email = Mail("morador");
        await api.AddMemberAsync(condoId, email, Role.Resident);
        return await api.LoginAsync(email);
    }

    private static async Task<HttpResponseMessage> PhotoAsync(HttpClient client, Guid visit, byte[] bytes, string name = "portao.png")
    {
        var part = new ByteArrayContent(bytes);
        part.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        using var form = new MultipartFormDataContent { { part, "file", name } };
        return await client.PostAsync($"/service/visits/{visit}/photos", form);
    }

    private static async Task<Guid> IdOf(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    private static async Task<string?> CodeOf(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString();

    private static Task<HttpResponseMessage> VisitAsync(HttpClient client, DateOnly date, string notes = "Ronda completa.") =>
        client.PostAsJsonAsync("/service/visits", new { date = Iso(date), notes });

    private static Task<HttpResponseMessage> AnswerAsync(HttpClient client, Guid survey, int score, string? comment = null) =>
        client.PutAsJsonAsync($"/service/surveys/{survey}/answer", new { score, comment });

    [Fact]
    public async Task A_visit_with_photos_keeps_the_week_and_every_resident_sees_it()
    {
        var (manager, resident, _) = await NewCondoAsync();
        var month = MonthOf(Monday);

        var before = await resident.GetFromJsonAsync<JsonElement>($"/service/visits?month={month}");
        var visit = await IdOf(await VisitAsync(manager, Today, " Portão da garagem com ruído. "));
        var photo = await IdOf(await PhotoAsync(manager, visit, Png, @"C:\fotos\portao.png"));
        var after = await resident.GetFromJsonAsync<JsonElement>($"/service/visits?month={month}");
        var download = await resident.GetAsync($"/service/visits/{visit}/photos/{photo}");

        static JsonElement ThisWeek(JsonElement list) => list.GetProperty("weeks").EnumerateArray().Single(w => w.GetProperty("start").GetString() == Iso(Monday));
        Assert.Equal(("Running", 0), (ThisWeek(before).GetProperty("state").GetString(), ThisWeek(before).GetProperty("visits").GetInt32()));
        Assert.Equal(JsonValueKind.Null, before.GetProperty("keptPercent").ValueKind);
        Assert.Equal(("Kept", 1, Iso(Monday.AddDays(6))), (ThisWeek(after).GetProperty("state").GetString(), ThisWeek(after).GetProperty("visits").GetInt32(), ThisWeek(after).GetProperty("end").GetString()));
        Assert.Equal((month, 1, 0, 100), (after.GetProperty("month").GetString(), after.GetProperty("kept").GetInt32(), after.GetProperty("missed").GetInt32(), after.GetProperty("keptPercent").GetInt32()));
        var item = Assert.Single(after.GetProperty("items").EnumerateArray());
        Assert.Equal((Iso(Today), "Portão da garagem com ruído."), (item.GetProperty("date").GetString(), item.GetProperty("notes").GetString()));
        var listed = Assert.Single(item.GetProperty("photos").EnumerateArray());
        Assert.Equal((photo, "portao.png", "image/png", (long)Png.Length), (listed.GetProperty("id").GetGuid(), listed.GetProperty("fileName").GetString(), listed.GetProperty("contentType").GetString(), listed.GetProperty("size").GetInt64()));
        Assert.Equal(HttpStatusCode.OK, download.StatusCode);
        Assert.Equal(Png, await download.Content.ReadAsByteArrayAsync());
        Assert.Equal("image/png", download.Content.Headers.ContentType!.MediaType);
        Assert.Equal("nosniff", download.Headers.GetValues("X-Content-Type-Options").Single());
    }

    [Fact]
    public async Task A_week_that_ended_without_a_visit_is_missed_once_the_visits_started()
    {
        var (manager, _, _) = await NewCondoAsync();
        var threeWeeksAgo = Monday.AddDays(-21);
        await VisitAsync(manager, threeWeeksAgo.AddDays(2));
        await VisitAsync(manager, Monday.AddDays(-7));

        var weeks = new Dictionary<string, string>();
        foreach (var month in new[] { MonthOf(Monday.AddDays(-28)), MonthOf(threeWeeksAgo), MonthOf(Monday) }.Distinct())
        foreach (var week in (await manager.GetFromJsonAsync<JsonElement>($"/service/visits?month={month}")).GetProperty("weeks").EnumerateArray())
            weeks[week.GetProperty("start").GetString()!] = week.GetProperty("state").GetString()!;

        Assert.Equal("NotCounted", weeks[Iso(Monday.AddDays(-28))]);
        Assert.Equal("Kept", weeks[Iso(threeWeeksAgo)]);
        Assert.Equal("Missed", weeks[Iso(Monday.AddDays(-14))]);
        Assert.Equal("Kept", weeks[Iso(Monday.AddDays(-7))]);
        Assert.Equal("Running", weeks[Iso(Monday)]);
    }

    [Fact]
    public async Task A_cancelled_visit_stays_listed_and_stops_counting_and_bad_requests_are_refused()
    {
        var (manager, _, _) = await NewCondoAsync();
        var visit = await IdOf(await VisitAsync(manager, Today));

        var future = await VisitAsync(manager, Today.AddDays(1));
        var noNotes = await VisitAsync(manager, Today, " ");
        var badMonth = await manager.GetAsync("/service/visits?month=2026-13");
        var notAnImage = await PhotoAsync(manager, visit, Encoding.ASCII.GetBytes("%PDF-1.7 not a photo"));
        var noFile = await manager.PostAsync($"/service/visits/{visit}/photos", new MultipartFormDataContent { { new StringContent("x"), "other" } });
        var unknownVisit = await PhotoAsync(manager, Guid.NewGuid(), Png);
        var noReason = await manager.PutAsJsonAsync($"/service/visits/{visit}/void", new { reason = "" });
        var voided = await manager.PutAsJsonAsync($"/service/visits/{visit}/void", new { reason = "Registrada no prédio errado." });
        var twice = await manager.PutAsJsonAsync($"/service/visits/{visit}/void", new { reason = "x" });
        var lateP = await PhotoAsync(manager, visit, Png);
        var list = await manager.GetFromJsonAsync<JsonElement>($"/service/visits?month={MonthOf(Monday)}");

        Assert.Equal((HttpStatusCode.BadRequest, "service.date_in_future"), (future.StatusCode, await CodeOf(future)));
        Assert.Equal((HttpStatusCode.BadRequest, "service.notes_required"), (noNotes.StatusCode, await CodeOf(noNotes)));
        Assert.Equal((HttpStatusCode.BadRequest, "service.invalid_month"), (badMonth.StatusCode, await CodeOf(badMonth)));
        Assert.Equal((HttpStatusCode.BadRequest, "service.photo_type_not_allowed"), (notAnImage.StatusCode, await CodeOf(notAnImage)));
        Assert.Equal((HttpStatusCode.BadRequest, "service.photo_required"), (noFile.StatusCode, await CodeOf(noFile)));
        Assert.Equal((HttpStatusCode.NotFound, "service.visit_not_found"), (unknownVisit.StatusCode, await CodeOf(unknownVisit)));
        Assert.Equal((HttpStatusCode.BadRequest, "service.reason_required"), (noReason.StatusCode, await CodeOf(noReason)));
        Assert.Equal(HttpStatusCode.OK, voided.StatusCode);
        Assert.Equal((HttpStatusCode.Conflict, "service.visit_voided"), (twice.StatusCode, await CodeOf(twice)));
        Assert.Equal((HttpStatusCode.Conflict, "service.visit_voided"), (lateP.StatusCode, await CodeOf(lateP)));
        Assert.Equal("Registrada no prédio errado.", Assert.Single(list.GetProperty("items").EnumerateArray()).GetProperty("voidReason").GetString());
        Assert.Equal((0, "Running"), (list.GetProperty("kept").GetInt32(), list.GetProperty("weeks").EnumerateArray().Single(w => w.GetProperty("start").GetString() == Iso(Monday)).GetProperty("state").GetString()));
    }

    [Fact]
    public async Task A_visit_takes_at_most_eight_photos()
    {
        var (manager, _, _) = await NewCondoAsync();
        var visit = await IdOf(await VisitAsync(manager, Today));
        for (var i = 0; i < 8; i++) await IdOf(await PhotoAsync(manager, visit, Png, $"foto-{i}.png"));

        var ninth = await PhotoAsync(manager, visit, Png);

        Assert.Equal((HttpStatusCode.Conflict, "service.too_many_photos"), (ninth.StatusCode, await CodeOf(ninth)));
    }

    [Fact]
    public async Task Residents_answer_a_survey_once_and_see_the_result_only_after_it_closes()
    {
        var (manager, first, condoId) = await NewCondoAsync();
        var (second, third) = (await NewResidentAsync(condoId), await NewResidentAsync(condoId));
        var survey = await IdOf(await manager.PostAsJsonAsync("/service/surveys", new { title = " Pesquisa de dezembro " }));

        var another = await manager.PostAsJsonAsync("/service/surveys", new { title = "Outra" });
        await AnswerAsync(first, survey, 2, "Demora para responder.");
        var changed = await AnswerAsync(first, survey, 4, " Melhorou. ");
        await AnswerAsync(second, survey, 5);
        await AnswerAsync(third, survey, 3, "Portaria confusa.");
        var badScore = await AnswerAsync(second, survey, 6);
        var team = await AnswerAsync(manager, survey, 5);
        var openForResident = (await first.GetFromJsonAsync<JsonElement>("/service/surveys"))[0];
        var openForTeam = (await manager.GetFromJsonAsync<JsonElement>("/service/surveys"))[0];
        var comments = await manager.GetFromJsonAsync<JsonElement>($"/service/surveys/{survey}/comments");
        var hidden = await first.GetAsync($"/service/surveys/{survey}/comments");
        var closed = await manager.PutAsync($"/service/surveys/{survey}/close", null);
        var closedTwice = await manager.PutAsync($"/service/surveys/{survey}/close", null);
        var late = await AnswerAsync(second, survey, 1);
        var closedForResident = (await second.GetFromJsonAsync<JsonElement>("/service/surveys"))[0];
        var reopened = await manager.PostAsJsonAsync("/service/surveys", new { title = "Pesquisa de janeiro" });

        Assert.Equal((HttpStatusCode.Conflict, "service.survey_already_open"), (another.StatusCode, await CodeOf(another)));
        Assert.Equal(HttpStatusCode.OK, changed.StatusCode);
        Assert.Equal((HttpStatusCode.BadRequest, "service.invalid_score"), (badScore.StatusCode, await CodeOf(badScore)));
        Assert.Equal((HttpStatusCode.Forbidden, "service.team_does_not_answer"), (team.StatusCode, await CodeOf(team)));
        Assert.Equal(("Pesquisa de dezembro", 3, 4, "Melhorou."), (openForResident.GetProperty("title").GetString(), openForResident.GetProperty("answers").GetInt32(), openForResident.GetProperty("myScore").GetInt32(), openForResident.GetProperty("myComment").GetString()));
        Assert.Equal(JsonValueKind.Null, openForResident.GetProperty("result").ValueKind);
        Assert.Equal(JsonValueKind.Null, openForTeam.GetProperty("myScore").ValueKind);
        Assert.Equal((40, 66), (openForTeam.GetProperty("result").GetProperty("averageTenths").GetInt32(), openForTeam.GetProperty("result").GetProperty("satisfiedPercent").GetInt32()));
        Assert.Equal([0, 0, 1, 1, 1], openForTeam.GetProperty("result").GetProperty("counts").EnumerateArray().Select(c => c.GetInt32()));
        Assert.Equal([(3, "Portaria confusa."), (4, "Melhorou.")], comments.EnumerateArray().Select(c => (c.GetProperty("score").GetInt32(), c.GetProperty("comment").GetString()!)));
        Assert.DoesNotContain("userId", comments.GetRawText(), StringComparison.OrdinalIgnoreCase);
        Assert.Equal(HttpStatusCode.Forbidden, hidden.StatusCode);
        Assert.Equal(HttpStatusCode.OK, closed.StatusCode);
        Assert.Equal((HttpStatusCode.Conflict, "service.survey_closed"), (closedTwice.StatusCode, await CodeOf(closedTwice)));
        Assert.Equal((HttpStatusCode.Conflict, "service.survey_closed"), (late.StatusCode, await CodeOf(late)));
        Assert.Equal((40, 5), (closedForResident.GetProperty("result").GetProperty("averageTenths").GetInt32(), closedForResident.GetProperty("myScore").GetInt32()));
        Assert.NotEqual(JsonValueKind.Null, closedForResident.GetProperty("closedAt").ValueKind);
        Assert.Equal(HttpStatusCode.Created, reopened.StatusCode);
    }

    [Fact]
    public async Task Residents_record_nothing_and_another_condo_sees_nothing()
    {
        var (manager, resident, _) = await NewCondoAsync();
        var (other, otherResident, _) = await NewCondoAsync();
        var visit = await IdOf(await VisitAsync(manager, Today));
        var photo = await IdOf(await PhotoAsync(manager, visit, Png));
        var survey = await IdOf(await manager.PostAsJsonAsync("/service/surveys", new { title = "Pesquisa" }));

        Assert.Equal(HttpStatusCode.Forbidden, (await VisitAsync(resident, Today)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await PhotoAsync(resident, visit, Png)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.PutAsJsonAsync($"/service/visits/{visit}/void", new { reason = "x" })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.PostAsJsonAsync("/service/surveys", new { title = "x" })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.PutAsync($"/service/surveys/{survey}/close", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonymous().GetAsync("/service/visits")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonymous().GetAsync("/service/surveys")).StatusCode);

        Assert.Equal(0, (await other.GetFromJsonAsync<JsonElement>($"/service/visits?month={MonthOf(Monday)}")).GetProperty("items").GetArrayLength());
        Assert.Empty((await other.GetFromJsonAsync<JsonElement>("/service/surveys")).EnumerateArray());
        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"/service/visits/{visit}/photos/{photo}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await PhotoAsync(other, visit, Png)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.PutAsJsonAsync($"/service/visits/{visit}/void", new { reason = "x" })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await AnswerAsync(otherResident, survey, 5)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.PutAsync($"/service/surveys/{survey}/close", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"/service/surveys/{survey}/comments")).StatusCode);
        // The open survey of one condo does not stop another condo from opening its own.
        Assert.Equal(HttpStatusCode.Created, (await other.PostAsJsonAsync("/service/surveys", new { title = "Pesquisa" })).StatusCode);
    }
}

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class ServiceContractTests(ApiFixture api)
{
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private async Task<(HttpClient Manager, HttpClient Staff, HttpClient Resident)> NewCondoAsync()
    {
        var (manager, staff, resident) = (Mail("sindico"), Mail("equipe"), Mail("morador"));
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Contrato", manager);
        await api.AddMemberAsync(condoId, staff, Role.Staff);
        await api.AddMemberAsync(condoId, resident, Role.Resident);
        return (await api.LoginAsync(manager), await api.LoginAsync(staff), await api.LoginAsync(resident));
    }

    private static async Task<(int Hours, int Quotes, bool Changed)> ContractOf(HttpClient client)
    {
        var json = await client.GetFromJsonAsync<JsonElement>("/service/contract");
        return (json.GetProperty("responseHours").GetInt32(), json.GetProperty("requiredQuotes").GetInt32(),
            json.GetProperty("updatedAt").ValueKind != JsonValueKind.Null);
    }

    [Fact]
    public async Task A_condo_starts_with_the_default_terms_and_everyone_reads_them()
    {
        var (manager, _, resident) = await NewCondoAsync();

        Assert.Equal((4, 3, false), await ContractOf(resident));
        Assert.Equal((4, 3, false), await ContractOf(manager));
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonymous().GetAsync("/service/contract")).StatusCode);
    }

    [Fact]
    public async Task Only_the_manager_changes_the_contract()
    {
        var (manager, staff, resident) = await NewCondoAsync();
        var terms = new { responseHours = 8, requiredQuotes = 2 };

        Assert.Equal(HttpStatusCode.Forbidden, (await resident.PutAsJsonAsync("/service/contract", terms)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.PutAsJsonAsync("/service/contract", terms)).StatusCode);
        Assert.Equal((4, 3, false), await ContractOf(resident));

        Assert.Equal(HttpStatusCode.OK, (await manager.PutAsJsonAsync("/service/contract", terms)).StatusCode);
        Assert.Equal((8, 2, true), await ContractOf(resident));

        Assert.Equal(HttpStatusCode.OK, (await manager.PutAsJsonAsync("/service/contract", new { responseHours = 2, requiredQuotes = 5 })).StatusCode);
        Assert.Equal((2, 5, true), await ContractOf(staff));
    }

    [Fact]
    public async Task Terms_out_of_range_are_refused_and_change_nothing()
    {
        var (manager, _, _) = await NewCondoAsync();

        var hours = await manager.PutAsJsonAsync("/service/contract", new { responseHours = 0, requiredQuotes = 3 });
        var quotes = await manager.PutAsJsonAsync("/service/contract", new { responseHours = 4, requiredQuotes = 6 });

        Assert.Equal(HttpStatusCode.BadRequest, hours.StatusCode);
        Assert.Equal("service.invalid_response_hours", (await hours.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString());
        Assert.Equal("service.invalid_required_quotes", (await quotes.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString());
        Assert.Equal((4, 3, false), await ContractOf(manager));
    }

    [Fact]
    public async Task The_contract_of_one_condo_does_not_reach_another()
    {
        var (first, _, _) = await NewCondoAsync();
        var (_, _, otherResident) = await NewCondoAsync();

        await first.PutAsJsonAsync("/service/contract", new { responseHours = 12, requiredQuotes = 1 });

        Assert.Equal((4, 3, false), await ContractOf(otherResident));
    }

    [Fact]
    public async Task Requests_and_hirings_follow_the_contract_from_the_change_on()
    {
        var (manager, _, resident) = await NewCondoAsync();
        var ticket = new { subject = "Portão", category = "Maintenance", body = "Não fecha." };

        var before = await (await resident.PostAsJsonAsync("/tickets", ticket)).Content.ReadFromJsonAsync<JsonElement>();
        await manager.PutAsJsonAsync("/service/contract", new { responseHours = 72, requiredQuotes = 1 });
        var after = await (await resident.PostAsJsonAsync("/tickets", ticket)).Content.ReadFromJsonAsync<JsonElement>();

        var gap = after.GetProperty("responseDueAt").GetDateTimeOffset() - before.GetProperty("responseDueAt").GetDateTimeOffset();
        Assert.True(gap > TimeSpan.FromDays(2), $"The later request should be due days after the earlier one, but the gap was {gap}.");

        var summary = await resident.GetFromJsonAsync<JsonElement>("/tickets/summary");
        Assert.Equal(72, summary.GetProperty("targetHours").GetInt32());

        var created = await (await manager.PostAsJsonAsync("/finance/procurements", new { title = "Pintura", description = "" })).Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(1, created.GetProperty("requiredQuotes").GetInt32());
        var id = created.GetProperty("id").GetGuid();
        var quoted = await (await manager.PostAsJsonAsync($"/finance/procurements/{id}/quotes", new { supplier = "A", amountCents = 100_00, notes = "" })).Content.ReadFromJsonAsync<JsonElement>();
        var quote = quoted.GetProperty("quotes")[0].GetProperty("id").GetGuid();
        var decided = await manager.PutAsJsonAsync($"/finance/procurements/{id}/decision", new { quoteId = quote, justification = (string?)null });
        Assert.Equal(HttpStatusCode.OK, decided.StatusCode);
    }

    private static string Month(int shift = 0) => DateTime.UtcNow.AddHours(-3).AddMonths(shift).ToString("yyyy-MM");

    private static async Task<JsonElement> PutContract(HttpClient client, object body) =>
        await (await client.PutAsJsonAsync("/service/contract", body)).Content.ReadFromJsonAsync<JsonElement>();

    private static (Guid Id, string Text, bool? Kept)[] Written(JsonElement contract) =>
        [.. contract.GetProperty("custom").EnumerateArray().Select(c => (
            c.GetProperty("id").GetGuid(), c.GetProperty("text").GetString()!,
            c.GetProperty("kept").ValueKind == JsonValueKind.Null ? (bool?)null : c.GetProperty("kept").GetBoolean()))];

    [Fact]
    public async Task A_condo_starts_with_every_measured_commitment_in_force_and_none_written()
    {
        var (_, _, resident) = await NewCondoAsync();

        var contract = await resident.GetFromJsonAsync<JsonElement>("/service/contract");

        Assert.All(new[] { "responseEnabled", "visitsEnabled", "receiptsEnabled", "quotesEnabled", "obligationsEnabled" },
            name => Assert.True(contract.GetProperty(name).GetBoolean(), name));
        Assert.Equal((1, "Week", 0), (contract.GetProperty("visitsCount").GetInt32(), contract.GetProperty("visitsPeriod").GetString(), contract.GetProperty("custom").GetArrayLength()));
    }

    [Fact]
    public async Task The_manager_leaves_commitments_out_and_a_field_not_sent_keeps_its_value()
    {
        var (manager, _, resident) = await NewCondoAsync();

        await PutContract(manager, new { receiptsEnabled = false, obligationsEnabled = false, visitsCount = 2, visitsPeriod = "Month" });
        await PutContract(manager, new { responseHours = 12 });

        var contract = await resident.GetFromJsonAsync<JsonElement>("/service/contract");
        Assert.Equal((false, false, true, true, true), (
            contract.GetProperty("receiptsEnabled").GetBoolean(), contract.GetProperty("obligationsEnabled").GetBoolean(),
            contract.GetProperty("responseEnabled").GetBoolean(), contract.GetProperty("visitsEnabled").GetBoolean(), contract.GetProperty("quotesEnabled").GetBoolean()));
        Assert.Equal((2, "Month", 12, 3), (
            contract.GetProperty("visitsCount").GetInt32(), contract.GetProperty("visitsPeriod").GetString(),
            contract.GetProperty("responseHours").GetInt32(), contract.GetProperty("requiredQuotes").GetInt32()));
    }

    [Fact]
    public async Task Visits_that_do_not_fit_the_period_are_refused()
    {
        var (manager, _, _) = await NewCondoAsync();

        var count = await manager.PutAsJsonAsync("/service/contract", new { visitsCount = 8, visitsPeriod = "Week" });
        var period = await manager.PutAsJsonAsync("/service/contract", new { visitsCount = 1, visitsPeriod = "Year" });

        Assert.Equal("service.invalid_visits_count", (await count.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString());
        Assert.Equal("service.invalid_visits_period", (await period.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString());
        Assert.Equal((4, 3, false), await ContractOf(manager));
    }

    [Fact]
    public async Task The_manager_writes_renames_and_takes_out_commitments()
    {
        var (manager, _, resident) = await NewCondoAsync();

        var first = Written(await PutContract(manager, new { custom = new[] { new { text = " Reunião mensal com o conselho " }, new { text = "Relatório até o dia 10" } } }));
        Assert.Equal(["Reunião mensal com o conselho", "Relatório até o dia 10"], first.Select(c => c.Text));

        var second = Written(await PutContract(manager, new { custom = new object[] { new { id = first[1].Id, text = "Relatório até o dia 5" }, new { text = "Plantão no sábado" } } }));
        Assert.Equal(["Relatório até o dia 5", "Plantão no sábado"], second.Select(c => c.Text));
        Assert.Equal(first[1].Id, second[0].Id);

        await PutContract(manager, new { responseHours = 6 });
        Assert.Equal(second.Select(c => c.Id), Written(await resident.GetFromJsonAsync<JsonElement>("/service/contract")).Select(c => c.Id));
    }

    [Fact]
    public async Task A_refused_written_commitment_saves_nothing_of_the_request()
    {
        var (manager, _, _) = await NewCondoAsync();
        var kept = Written(await PutContract(manager, new { custom = new[] { new { text = "Reunião mensal" } } }));

        var blank = await manager.PutAsJsonAsync("/service/contract", new { responseHours = 30, custom = new object[] { new { id = kept[0].Id, text = "Outro nome" }, new { text = "  " } } });
        var many = await manager.PutAsJsonAsync("/service/contract", new { custom = Enumerable.Range(0, 11).Select(i => new { text = $"Compromisso {i}" }) });
        var unknown = await manager.PutAsJsonAsync("/service/contract", new { custom = new[] { new { id = Guid.NewGuid(), text = "Fantasma" } } });

        Assert.Equal("service.commitment_text_required", (await blank.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString());
        Assert.Equal("service.too_many_commitments", (await many.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString());
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        var contract = await manager.GetFromJsonAsync<JsonElement>("/service/contract");
        Assert.Equal(4, contract.GetProperty("responseHours").GetInt32());
        Assert.Equal(["Reunião mensal"], Written(contract).Select(c => c.Text));
    }

    [Fact]
    public async Task Only_the_manager_marks_a_written_commitment_and_everyone_reads_the_mark()
    {
        var (manager, staff, resident) = await NewCondoAsync();
        var id = Written(await PutContract(manager, new { custom = new[] { new { text = "Reunião mensal" } } }))[0].Id;
        var url = $"/service/commitments/{id}/marks/{Month()}";

        Assert.Equal(HttpStatusCode.Forbidden, (await resident.PutAsJsonAsync(url, new { kept = true })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.PutAsJsonAsync(url, new { kept = true })).StatusCode);
        Assert.Null(Written(await resident.GetFromJsonAsync<JsonElement>("/service/contract"))[0].Kept);

        Assert.Equal(HttpStatusCode.OK, (await manager.PutAsJsonAsync(url, new { kept = true })).StatusCode);
        Assert.True(Written(await resident.GetFromJsonAsync<JsonElement>("/service/contract"))[0].Kept);
        Assert.Null(Written(await resident.GetFromJsonAsync<JsonElement>($"/service/contract?month={Month(-1)}"))[0].Kept);

        await manager.PutAsJsonAsync(url, new { kept = false });
        Assert.False(Written(await resident.GetFromJsonAsync<JsonElement>($"/service/contract?month={Month()}"))[0].Kept);

        await manager.PutAsJsonAsync(url, new { kept = (bool?)null });
        Assert.Null(Written(await resident.GetFromJsonAsync<JsonElement>("/service/contract"))[0].Kept);
    }

    [Fact]
    public async Task A_mark_needs_a_month_that_started_and_a_commitment_of_the_same_condo()
    {
        var (manager, _, _) = await NewCondoAsync();
        var (other, _, _) = await NewCondoAsync();
        var id = Written(await PutContract(manager, new { custom = new[] { new { text = "Reunião mensal" } } }))[0].Id;

        var future = await manager.PutAsJsonAsync($"/service/commitments/{id}/marks/{Month(1)}", new { kept = true });
        var invalid = await manager.PutAsJsonAsync($"/service/commitments/{id}/marks/dezembro", new { kept = true });
        var foreign = await other.PutAsJsonAsync($"/service/commitments/{id}/marks/{Month()}", new { kept = true });

        Assert.Equal("service.month_in_future", (await future.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString());
        Assert.Equal("service.invalid_month", (await invalid.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString());
        Assert.Equal(HttpStatusCode.NotFound, foreign.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await manager.GetAsync("/service/contract?month=13")).StatusCode);
    }

    [Fact]
    public async Task A_commitment_taken_out_stays_in_the_months_it_was_marked_in()
    {
        var (manager, _, resident) = await NewCondoAsync();
        var written = Written(await PutContract(manager, new { custom = new[] { new { text = "Reunião mensal" }, new { text = "Plantão no sábado" } } }));
        await manager.PutAsJsonAsync($"/service/commitments/{written[0].Id}/marks/{Month(-1)}", new { kept = false });

        await PutContract(manager, new { custom = Array.Empty<object>() });

        Assert.Empty(Written(await resident.GetFromJsonAsync<JsonElement>("/service/contract")));
        Assert.Equal([(written[0].Id, "Reunião mensal", (bool?)false)], Written(await resident.GetFromJsonAsync<JsonElement>($"/service/contract?month={Month(-1)}")));
    }

    [Fact]
    public async Task Visits_are_judged_by_what_the_contract_promises()
    {
        var (manager, _, resident) = await NewCondoAsync();
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(-3));
        await manager.PostAsJsonAsync("/service/visits", new { date = today, notes = "Ronda." });

        var weekly = await resident.GetFromJsonAsync<JsonElement>("/service/visits");
        await PutContract(manager, new { visitsCount = 2, visitsPeriod = "Month" });
        var monthly = await resident.GetFromJsonAsync<JsonElement>("/service/visits");

        Assert.Equal((1, "Week", 1), (weekly.GetProperty("required").GetInt32(), weekly.GetProperty("period").GetString(), weekly.GetProperty("monthVisits").GetInt32()));
        Assert.Equal((2, "Month", 1, 0, 0, 50), (
            monthly.GetProperty("required").GetInt32(), monthly.GetProperty("period").GetString(), monthly.GetProperty("monthVisits").GetInt32(),
            monthly.GetProperty("kept").GetInt32(), monthly.GetProperty("missed").GetInt32(), monthly.GetProperty("keptPercent").GetInt32()));
    }

    [Fact]
    public async Task A_building_without_the_quotes_commitment_decides_a_hiring_with_one_quote()
    {
        var (manager, _, _) = await NewCondoAsync();
        await PutContract(manager, new { quotesEnabled = false });

        var created = await (await manager.PostAsJsonAsync("/finance/procurements", new { title = "Pintura", description = "" })).Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(1, created.GetProperty("requiredQuotes").GetInt32());
        Assert.Equal(3, (await manager.GetFromJsonAsync<JsonElement>("/service/contract")).GetProperty("requiredQuotes").GetInt32());
    }
}
