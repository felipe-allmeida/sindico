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
