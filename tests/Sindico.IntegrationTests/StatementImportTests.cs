using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Identity.Domain;
using Sindico.UnitTests.Support;

namespace Sindico.IntegrationTests;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class StatementImportTests(ApiFixture api)
{
    /// <summary>
    ///     The first day of last month in the Brasília calendar: a statement of a whole month that is never in the future.
    /// </summary>
    private static readonly DateOnly Month = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(-3)).AddDays(1 - DateTime.UtcNow.AddHours(-3).Day).AddMonths(-1);

    private static string MonthText => Month.ToString("yyyy-MM");
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";
    private static DateOnly Day(int day) => Month.AddDays(day - 1);

    /// <summary>
    ///     Returns an invented statement of last month: the energy bill paid twice, an elevator bill with a part
    ///     inside and a water bill of the month before.
    /// </summary>
    private static byte[] Statement(string? account = "Residencial", params object?[][] extra)
    {
        var (competence, before) = (Month.ToString("MM/yyyy"), Month.AddMonths(-1).ToString("MM/yyyy"));
        return StatementSheet.Statement(account,
        [
            StatementSheet.Line(Day(5), "Cotas condominiais", null, competence: competence, credit: 98_450.00m),
            StatementSheet.Line(Day(6), "Energia elétrica", 8_412.37m, "CEEE Equatorial", competence),
            StatementSheet.Line(Day(9), "Manutenção mensal do elevador e troca de peça do freio", 3_980.00m, "Elevadores Atlântida", competence),
            StatementSheet.Line(Day(12), "Água e esgoto", 6_120.90m, "Corsan", before),
            StatementSheet.Line(Day(18), "Energia elétrica", 8_412.37m, "CEEE Equatorial", competence),
            .. extra,
        ], closing: 152_340.18m, reserve: 87_900.00m, events: 12_450.00m, delinquency: 9_876.54m);
    }

    private static async Task<HttpResponseMessage> SendAsync(HttpClient client, string path, byte[]? file, string? account, string name = "extrato.xlsx")
    {
        using var form = new MultipartFormDataContent();
        if (account is not null) form.Add(new StringContent(account), "account");
        if (file is not null)
        {
            var part = new ByteArrayContent(file);
            part.Headers.ContentType = new MediaTypeHeaderValue("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
            form.Add(part, "file", name);
        }

        return await client.PostAsync(path, form);
    }

    private static Task<HttpResponseMessage> PreviewAsync(HttpClient client, byte[]? file, string? account = "Residencial") =>
        SendAsync(client, "/finance/imports/preview", file, account);

    private static Task<HttpResponseMessage> ImportAsync(HttpClient client, byte[]? file, string? account = "Residencial") =>
        SendAsync(client, "/finance/imports", file, account);

    private static async Task<JsonElement> Json(HttpResponseMessage response) => await response.Content.ReadFromJsonAsync<JsonElement>();
    private static async Task<string?> CodeOf(HttpResponseMessage response) => (await Json(response)).GetProperty("error_code").GetString();
    private static (int New, int Repeated, int Invalid) Counts(JsonElement import) =>
        (import.GetProperty("new").GetInt32(), import.GetProperty("repeated").GetInt32(), import.GetProperty("invalid").GetInt32());

    /// <summary>
    ///     Creates a building with a residential and a commercial part, its manager and one owner in each part.
    /// </summary>
    private async Task<(HttpClient Manager, HttpClient Home, HttpClient Shop)> NewBuildingAsync()
    {
        var (managerEmail, homeEmail, shopEmail) = (Mail("sindico"), Mail("morador"), Mail("lojista"));
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Extrato", managerEmail);
        await api.AddMemberAsync(condoId, homeEmail, Role.Resident);
        await api.AddMemberAsync(condoId, shopEmail, Role.Resident);
        var (manager, home, shop) = (await api.LoginAsync(managerEmail), await api.LoginAsync(homeEmail), await api.LoginAsync(shopEmail));
        await manager.PostAsJsonAsync("/units", new { part = "Residencial", numbers = new[] { "101" } });
        await manager.PostAsJsonAsync("/units", new { part = "Comercial", numbers = new[] { "101" } });
        var units = (await manager.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray().ToList();
        Guid UnitOf(string part) => units.Single(u => u.GetProperty("part").GetString() == part).GetProperty("id").GetGuid();
        async Task<Guid> Me(HttpClient client) => Guid.Parse((await client.GetFromJsonAsync<JsonElement>("/me")).GetProperty("userId").GetString()!);
        await manager.PutAsJsonAsync($"/units/{UnitOf("RESIDENCIAL")}/residents/{await Me(home)}", new { kind = "Owner" });
        await manager.PutAsJsonAsync($"/units/{UnitOf("COMERCIAL")}/residents/{await Me(shop)}", new { kind = "Owner" });
        return (manager, home, shop);
    }

    [Fact]
    public async Task The_preview_records_nothing_and_the_confirmation_records_every_line_once()
    {
        var (manager, _, _) = await NewBuildingAsync();

        var preview = await PreviewAsync(manager, Statement());
        var before = await manager.GetFromJsonAsync<JsonElement>($"/finance/statement?month={MonthText}");
        var confirmed = await ImportAsync(manager, Statement());
        var after = await manager.GetFromJsonAsync<JsonElement>($"/finance/statement?month={MonthText}");
        var again = await ImportAsync(manager, Statement());
        var previewAgain = await Json(await PreviewAsync(manager, Statement()));
        var longer = await Json(await ImportAsync(manager, Statement("Residencial", StatementSheet.Line(Day(20), "Limpeza das áreas comuns", 4_300.00m))));
        var history = await manager.GetFromJsonAsync<JsonElement>("/finance/imports");

        var shown = await Json(preview);
        Assert.Equal(HttpStatusCode.OK, preview.StatusCode);
        Assert.Equal((5, 0, 0), Counts(shown));
        Assert.Equal(("RESIDENCIAL", "Residencial", "extrato.xlsx"), (shown.GetProperty("account").GetString(), shown.GetProperty("fileAccount").GetString(), shown.GetProperty("fileName").GetString()));
        Assert.Equal((9_845_000, 2_692_564), (shown.GetProperty("incomeCents").GetInt64(), shown.GetProperty("expenseCents").GetInt64()));
        Assert.Equal((15_234_018, 8_790_000, 1_245_000, 987_654), (shown.GetProperty("closingBalanceCents").GetInt64(), shown.GetProperty("reserveFundCents").GetInt64(),
            shown.GetProperty("eventsFundCents").GetInt64(), shown.GetProperty("delinquencyCents").GetInt64()));
        Assert.Equal(JsonValueKind.Null, shown.GetProperty("id").ValueKind);
        var energy = shown.GetProperty("lines")[1];
        Assert.Equal(("Energia elétrica", "Expense", "Utilities", "New", MonthText),
            (energy.GetProperty("description").GetString(), energy.GetProperty("kind").GetString(), energy.GetProperty("category").GetString(),
                energy.GetProperty("status").GetString(), energy.GetProperty("competenceMonth").GetString()));
        Assert.Equal(0, before.GetProperty("entries").GetArrayLength());

        Assert.Equal(HttpStatusCode.Created, confirmed.StatusCode);
        Assert.Equal(5, after.GetProperty("entries").GetArrayLength());
        Assert.Equal((9_845_000, 2_692_564), (after.GetProperty("incomeCents").GetInt64(), after.GetProperty("expenseCents").GetInt64()));
        Assert.All(after.GetProperty("entries").EnumerateArray(), e => Assert.True(e.GetProperty("imported").GetBoolean() && e.GetProperty("account").GetString() == "RESIDENCIAL"));

        Assert.Equal((HttpStatusCode.Conflict, "finance.nothing_to_import"), (again.StatusCode, await CodeOf(again)));
        Assert.Equal((0, 5, 0), Counts(previewAgain));
        Assert.Equal((1, 5, 0), Counts(longer));
        Assert.Equal(6, (await manager.GetFromJsonAsync<JsonElement>($"/finance/statement?month={MonthText}")).GetProperty("entries").GetArrayLength());
        Assert.Equal([1, 5], history.EnumerateArray().Select(i => i.GetProperty("entries").GetInt32()));
    }

    [Fact]
    public async Task The_summary_points_out_the_bill_paid_twice_the_part_in_the_maintenance_bill_and_the_late_month_and_the_team_reviews_them()
    {
        var (manager, home, _) = await NewBuildingAsync();
        await ImportAsync(manager, Statement());

        var summary = await manager.GetFromJsonAsync<JsonElement>($"/finance/summary?month={MonthText}");
        var findings = summary.GetProperty("findings").EnumerateArray().ToList();
        JsonElement Of(string kind) => findings.Single(f => f.GetProperty("kind").GetString() == kind);
        var duplicate = Of("Duplicate");
        var key = duplicate.GetProperty("key").GetString();
        var reviewed = await manager.PutAsJsonAsync($"/finance/findings/{key}", new { month = MonthText, verdict = "Problem", note = " Pedi o estorno à administradora. " });
        var changed = await manager.PutAsJsonAsync($"/finance/findings/{key}", new { month = MonthText, verdict = "Cleared", note = "" });
        var badVerdict = await manager.PutAsJsonAsync($"/finance/findings/{key}", new { month = MonthText, verdict = "Maybe" });
        var noMonth = await manager.PutAsJsonAsync($"/finance/findings/{key}", new { verdict = "Cleared" });
        var unknown = await manager.PutAsJsonAsync($"/finance/findings/{new string('0', 64)}", new { month = MonthText, verdict = "Cleared" });
        var forbidden = await home.PutAsJsonAsync($"/finance/findings/{key}", new { month = MonthText, verdict = "Cleared" });
        var afterReview = (await manager.GetFromJsonAsync<JsonElement>($"/finance/summary?month={MonthText}")).GetProperty("findings").EnumerateArray()
            .Single(f => f.GetProperty("key").GetString() == key);
        var forHome = await home.GetFromJsonAsync<JsonElement>($"/finance/summary?month={MonthText}");

        Assert.Equal((9_845_000, 2_692_564, 7_152_436, 5), (summary.GetProperty("incomeCents").GetInt64(), summary.GetProperty("expenseCents").GetInt64(),
            summary.GetProperty("resultCents").GetInt64(), summary.GetProperty("entries").GetInt32()));
        Assert.Equal(JsonValueKind.Null, summary.GetProperty("previous").ValueKind);
        Assert.Equal([841_237, 841_237, 612_090, 398_000], summary.GetProperty("topExpenses").EnumerateArray().Select(e => e.GetProperty("amountCents").GetInt64()));
        Assert.Equal(3, findings.Count);
        Assert.Equal((2, 841_237, "RESIDENCIAL"), (duplicate.GetProperty("entries").GetArrayLength(), duplicate.GetProperty("amountCents").GetInt64(), duplicate.GetProperty("account").GetString()));
        Assert.All(duplicate.GetProperty("entries").EnumerateArray(), e => Assert.Equal("Energia elétrica", e.GetProperty("description").GetString()));
        Assert.Equal(398_000, Of("PartsInMaintenance").GetProperty("amountCents").GetInt64());
        Assert.Equal(Month.AddMonths(-1).ToString("yyyy-MM"), Of("OutOfCompetence").GetProperty("competenceMonth").GetString());
        Assert.Equal(JsonValueKind.Null, duplicate.GetProperty("verdict").ValueKind);

        Assert.Equal(HttpStatusCode.OK, reviewed.StatusCode);
        var firstReview = await Json(reviewed);
        Assert.Equal(("Problem", "Pedi o estorno à administradora."), (firstReview.GetProperty("verdict").GetString(), firstReview.GetProperty("note").GetString()));
        Assert.Equal(HttpStatusCode.OK, changed.StatusCode);
        Assert.Equal(("Cleared", ""), (afterReview.GetProperty("verdict").GetString(), afterReview.GetProperty("note").GetString()));
        Assert.Equal((HttpStatusCode.BadRequest, "finance.invalid_verdict"), (badVerdict.StatusCode, await CodeOf(badVerdict)));
        Assert.Equal((HttpStatusCode.BadRequest, "finance.invalid_month"), (noMonth.StatusCode, await CodeOf(noMonth)));
        Assert.Equal((HttpStatusCode.NotFound, "finance.finding_not_found"), (unknown.StatusCode, await CodeOf(unknown)));
        Assert.Equal(HttpStatusCode.Forbidden, forbidden.StatusCode);
        // The owner reads the numbers of the own part, never the questions the team is still checking.
        Assert.Equal(2_692_564, forHome.GetProperty("expenseCents").GetInt64());
        Assert.Equal(JsonValueKind.Null, forHome.GetProperty("findings").ValueKind);
    }

    [Fact]
    public async Task The_summary_compares_the_month_with_the_one_before_and_can_be_of_one_account()
    {
        var (manager, _, _) = await NewBuildingAsync();
        await ImportAsync(manager, Statement());
        var next = Month.AddMonths(1);
        await ImportAsync(manager, StatementSheet.Statement(null,
        [
            StatementSheet.Line(next, "Energia elétrica", 9_000.00m),
            StatementSheet.Line(next, "Seguro predial", 1_500.00m),
        ]), account: "");

        var all = await manager.GetFromJsonAsync<JsonElement>($"/finance/summary?month={next:yyyy-MM}");
        var general = await manager.GetFromJsonAsync<JsonElement>($"/finance/summary?month={next:yyyy-MM}&account=");
        var home = await manager.GetFromJsonAsync<JsonElement>($"/finance/summary?month={next:yyyy-MM}&account=residencial");
        var invalid = await manager.GetAsync("/finance/summary?month=2026-13");

        Assert.Equal((9_845_000, 2_692_564), (all.GetProperty("previous").GetProperty("incomeCents").GetInt64(), all.GetProperty("previous").GetProperty("expenseCents").GetInt64()));
        Assert.Equal(1_050_000, all.GetProperty("expenseCents").GetInt64());
        Assert.Equal(["Utilities:900000:2294564", "Maintenance:0:398000", "Insurance:150000:0"],
            all.GetProperty("changes").EnumerateArray().Select(c => $"{c.GetProperty("category").GetString()}:{c.GetProperty("cents").GetInt64()}:{c.GetProperty("previousCents").GetInt64()}"));
        Assert.Equal(["COMERCIAL", "RESIDENCIAL"], all.GetProperty("accounts").EnumerateArray().Select(a => a.GetString()));
        Assert.Equal((1_050_000, JsonValueKind.Null), (general.GetProperty("expenseCents").GetInt64(), general.GetProperty("previous").ValueKind));
        Assert.Equal((0, 2_692_564), (home.GetProperty("expenseCents").GetInt64(), home.GetProperty("previous").GetProperty("expenseCents").GetInt64()));
        Assert.Equal((HttpStatusCode.BadRequest, "finance.invalid_month"), (invalid.StatusCode, await CodeOf(invalid)));
    }

    [Fact]
    public async Task The_panel_shows_each_person_the_general_account_and_the_account_of_the_own_part_with_what_the_statements_inform()
    {
        var (manager, home, shop) = await NewBuildingAsync();
        var empty = await manager.GetFromJsonAsync<JsonElement>("/finance/panel");
        await ImportAsync(manager, Statement());
        await ImportAsync(manager, StatementSheet.Statement("Geral", [StatementSheet.Line(Day(3), "Seguro predial", 1_500.00m)], closing: -250.00m), account: "");

        var forManager = await manager.GetFromJsonAsync<JsonElement>("/finance/panel");
        var forHome = await home.GetFromJsonAsync<JsonElement>("/finance/panel");
        var forShop = await shop.GetFromJsonAsync<JsonElement>("/finance/panel");
        static string[] Lines(JsonElement panel) => [.. panel.GetProperty("accounts").EnumerateArray().Select(a =>
            $"{a.GetProperty("account").GetString()}|{a.GetProperty("balanceCents")}|{a.GetProperty("balanceOn")}|{a.GetProperty("reserveFundCents")}|{a.GetProperty("eventsFundCents")}|{a.GetProperty("delinquencyCents")}")];

        Assert.Equal(["||||||", "COMERCIAL|||||", "RESIDENCIAL|||||"], Lines(empty).Select(l => l.Length == 5 ? "||||||" : l));
        Assert.Equal(JsonValueKind.Null, empty.GetProperty("lastImportAt").ValueKind);
        Assert.Equal(
            [$"|-25000|{Day(3):yyyy-MM-dd}|||", "COMERCIAL|||||", $"RESIDENCIAL|15234018|{Day(18):yyyy-MM-dd}|8790000|1245000|987654"], Lines(forManager));
        Assert.Equal([$"|-25000|{Day(3):yyyy-MM-dd}|||", $"RESIDENCIAL|15234018|{Day(18):yyyy-MM-dd}|8790000|1245000|987654"], Lines(forHome));
        Assert.Equal([$"|-25000|{Day(3):yyyy-MM-dd}|||", "COMERCIAL|||||"], Lines(forShop));
        Assert.Equal(JsonValueKind.String, forManager.GetProperty("lastImportAt").ValueKind);
    }

    [Fact]
    public async Task Only_the_team_imports_and_a_file_that_is_not_a_statement_is_refused()
    {
        var (manager, home, _) = await NewBuildingAsync();
        var (other, _, _) = await NewBuildingAsync();
        await ImportAsync(manager, Statement());

        var notSheet = await PreviewAsync(manager, "%PDF-1.7 a statement in PDF"u8.ToArray());
        var noLines = await ImportAsync(manager, StatementSheet.Statement("Residencial", []));
        var noFile = await PreviewAsync(manager, null);
        var emptyFile = await ImportAsync(manager, []);
        var unknownAccount = await PreviewAsync(manager, Statement(), account: "Garagem");
        var future = await Json(await PreviewAsync(manager, StatementSheet.Statement(null, [StatementSheet.Line(Month.AddMonths(3), "Adiantado", 10m), StatementSheet.Line(Day(2), "Hoje não", 0m)]), account: null));

        Assert.Equal((HttpStatusCode.BadRequest, "finance.statement_unreadable"), (notSheet.StatusCode, await CodeOf(notSheet)));
        Assert.Equal((HttpStatusCode.BadRequest, "finance.statement_empty"), (noLines.StatusCode, await CodeOf(noLines)));
        Assert.Equal((HttpStatusCode.BadRequest, "finance.file_required"), (noFile.StatusCode, await CodeOf(noFile)));
        Assert.Equal((HttpStatusCode.BadRequest, "finance.file_required"), (emptyFile.StatusCode, await CodeOf(emptyFile)));
        Assert.Equal((HttpStatusCode.BadRequest, "finance.unknown_account"), (unknownAccount.StatusCode, await CodeOf(unknownAccount)));
        Assert.Equal((0, 0, 2), Counts(future));
        Assert.Equal("", future.GetProperty("account").GetString());
        Assert.All(future.GetProperty("lines").EnumerateArray(), l => Assert.False(string.IsNullOrEmpty(l.GetProperty("error").GetString())));

        Assert.Equal(HttpStatusCode.Forbidden, (await PreviewAsync(home, Statement())).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await ImportAsync(home, Statement())).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await home.GetAsync("/finance/imports")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonymous().GetAsync("/finance/panel")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonymous().GetAsync("/finance/summary")).StatusCode);

        // Another building sees none of it, and the same file there is all new.
        Assert.Empty((await other.GetFromJsonAsync<JsonElement>("/finance/imports")).EnumerateArray());
        Assert.Equal(0, (await other.GetFromJsonAsync<JsonElement>($"/finance/summary?month={MonthText}")).GetProperty("entries").GetInt32());
        Assert.Equal((5, 0, 0), Counts(await Json(await PreviewAsync(other, Statement()))));
    }
}
