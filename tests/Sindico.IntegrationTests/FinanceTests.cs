using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Sindico.Identity.Domain;

namespace Sindico.IntegrationTests;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class FinanceTests(ApiFixture api)
{
    private static readonly byte[] Pdf = Encoding.ASCII.GetBytes("%PDF-1.7\nfake receipt for tests\n%%EOF");

    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";
    private string Today => api.Today.ToString("yyyy-MM-dd");

    private async Task<(HttpClient Manager, HttpClient Resident, HttpClient Counselor)> NewCondoAsync()
    {
        var (managerEmail, residentEmail, counselorEmail) = (Mail("sindico"), Mail("morador"), Mail("conselho"));
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Contas", managerEmail);
        await api.AddMemberAsync(condoId, residentEmail, Role.Resident);
        await api.AddMemberAsync(condoId, counselorEmail, Role.Counselor);
        return (await api.LoginAsync(managerEmail), await api.LoginAsync(residentEmail), await api.LoginAsync(counselorEmail));
    }

    private static async Task<HttpResponseMessage> UploadAsync(HttpClient client, byte[] bytes, string name = "nota.pdf", string type = "application/pdf")
    {
        var part = new ByteArrayContent(bytes);
        part.Headers.ContentType = new MediaTypeHeaderValue(type);
        using var form = new MultipartFormDataContent { { part, "file", name } };
        return await client.PostAsync("/finance/files", form);
    }

    private static async Task<Guid> IdOf(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    private static async Task<string?> CodeOf(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString();

    [Fact]
    public async Task The_team_records_an_expense_with_receipt_and_every_resident_reads_the_statement_and_the_file()
    {
        var (manager, resident, _) = await NewCondoAsync();
        var fileId = await IdOf(await UploadAsync(manager, Pdf, @"C:\notas\nota fiscal.pdf", "text/html"));
        var expense = await manager.PostAsJsonAsync("/finance/entries", new
        {
            date = Today, description = "Conserto do portão", category = "Maintenance", amountCents = 45000, supplier = "Serralheria Sul", receiptFileId = fileId,
        });
        await manager.PostAsJsonAsync("/finance/entries", new { date = Today, description = "Taxas do mês", category = "Fees", amountCents = 1200000 });
        await manager.PostAsJsonAsync("/finance/entries", new { date = Today, description = "Água", category = "Utilities", amountCents = 30000 });

        var statement = await resident.GetFromJsonAsync<JsonElement>("/finance/statement");
        var download = await resident.GetAsync($"/finance/files/{fileId}");

        Assert.Equal(HttpStatusCode.Created, expense.StatusCode);
        Assert.Equal((1200000, 75000, 1125000), (statement.GetProperty("incomeCents").GetInt64(), statement.GetProperty("expenseCents").GetInt64(), statement.GetProperty("resultCents").GetInt64()));
        Assert.Equal((2, 1, 50), (statement.GetProperty("expenses").GetInt32(), statement.GetProperty("withReceipt").GetInt32(), statement.GetProperty("receiptPercent").GetInt32()));
        Assert.Equal(3, statement.GetProperty("entries").GetArrayLength());
        Assert.Equal(Today[..7], statement.GetProperty("month").GetString());
        Assert.Equal(HttpStatusCode.OK, download.StatusCode);
        Assert.Equal(Pdf, await download.Content.ReadAsByteArrayAsync());
        // The type comes from the bytes, not from what the browser declared, and the folder is dropped from the name.
        Assert.Equal("application/pdf", download.Content.Headers.ContentType!.MediaType);
        Assert.Equal("nota fiscal.pdf", download.Content.Headers.ContentDisposition!.FileNameStar);
        Assert.Equal("nosniff", download.Headers.GetValues("X-Content-Type-Options").Single());
    }

    [Fact]
    public async Task Residents_and_counselors_read_but_never_write_the_accounts()
    {
        var (manager, resident, counselor) = await NewCondoAsync();
        var entryId = await IdOf(await manager.PostAsJsonAsync("/finance/entries", new { date = Today, description = "Luz", category = "Utilities", amountCents = 100 }));
        var procurementId = await IdOf(await manager.PostAsJsonAsync("/finance/procurements", new { title = "Pintura" }));

        foreach (var reader in new[] { resident, counselor })
        {
            Assert.Equal(HttpStatusCode.OK, (await reader.GetAsync("/finance/statement")).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await reader.GetAsync("/finance/procurements")).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await reader.GetAsync($"/finance/procurements/{procurementId}")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await UploadAsync(reader, Pdf)).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await reader.PostAsJsonAsync("/finance/entries", new { date = Today, description = "x", category = "Fees", amountCents = 1 })).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await reader.PutAsJsonAsync($"/finance/entries/{entryId}/void", new { reason = "x" })).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await reader.PutAsJsonAsync($"/finance/entries/{entryId}/receipt", new { fileId = Guid.NewGuid() })).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await reader.PostAsJsonAsync("/finance/procurements", new { title = "x" })).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await reader.PostAsJsonAsync($"/finance/procurements/{procurementId}/quotes", new { supplier = "x", amountCents = 1 })).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await reader.PutAsJsonAsync($"/finance/procurements/{procurementId}/decision", new { quoteId = Guid.NewGuid() })).StatusCode);
        }

        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonymous().GetAsync("/finance/statement")).StatusCode);
    }

    [Fact]
    public async Task Another_condo_sees_no_entry_no_hiring_and_no_file()
    {
        var (manager, _, _) = await NewCondoAsync();
        var (other, _, _) = await NewCondoAsync();
        var fileId = await IdOf(await UploadAsync(manager, Pdf));
        var entryId = await IdOf(await manager.PostAsJsonAsync("/finance/entries", new { date = Today, description = "Luz", category = "Utilities", amountCents = 100 }));
        var procurementId = await IdOf(await manager.PostAsJsonAsync("/finance/procurements", new { title = "Pintura" }));

        Assert.Equal(0, (await other.GetFromJsonAsync<JsonElement>("/finance/statement")).GetProperty("entries").GetArrayLength());
        Assert.Empty((await other.GetFromJsonAsync<JsonElement>("/finance/procurements")).EnumerateArray());
        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"/finance/files/{fileId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"/finance/procurements/{procurementId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.PutAsJsonAsync($"/finance/entries/{entryId}/void", new { reason = "x" })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.PostAsJsonAsync($"/finance/procurements/{procurementId}/quotes", new { supplier = "x", amountCents = 1 })).StatusCode);
        // A file of another condo cannot be linked as the receipt of an entry.
        var stolen = await other.PostAsJsonAsync("/finance/entries", new { date = Today, description = "x", category = "Utilities", amountCents = 1, receiptFileId = fileId });
        Assert.Equal((HttpStatusCode.NotFound, "finance.file_not_found"), (stolen.StatusCode, await CodeOf(stolen)));
    }

    [Fact]
    public async Task A_file_that_is_not_a_document_or_an_image_is_refused()
    {
        var (manager, _, _) = await NewCondoAsync();

        var html = await UploadAsync(manager, Encoding.ASCII.GetBytes("<html><script>alert(1)</script></html>"), "nota.pdf");
        var empty = await UploadAsync(manager, []);
        var missing = await manager.PostAsync("/finance/files", new MultipartFormDataContent { { new StringContent("x"), "other" } });

        Assert.Equal((HttpStatusCode.BadRequest, "finance.file_type_not_allowed"), (html.StatusCode, await CodeOf(html)));
        Assert.Equal((HttpStatusCode.BadRequest, "finance.file_required"), (empty.StatusCode, await CodeOf(empty)));
        Assert.Equal(HttpStatusCode.BadRequest, missing.StatusCode);
    }

    [Fact]
    public async Task A_cancelled_entry_stays_listed_and_leaves_the_totals_and_a_receipt_is_attached_later()
    {
        var (manager, _, _) = await NewCondoAsync();
        var wrong = await IdOf(await manager.PostAsJsonAsync("/finance/entries", new { date = Today, description = "Luz em dobro", category = "Utilities", amountCents = 500 }));
        var right = await IdOf(await manager.PostAsJsonAsync("/finance/entries", new { date = Today, description = "Luz", category = "Utilities", amountCents = 500 }));
        var fileId = await IdOf(await UploadAsync(manager, Pdf));

        var noReason = await manager.PutAsJsonAsync($"/finance/entries/{wrong}/void", new { reason = " " });
        var voided = await manager.PutAsJsonAsync($"/finance/entries/{wrong}/void", new { reason = "Lançado em dobro" });
        var again = await manager.PutAsJsonAsync($"/finance/entries/{wrong}/void", new { reason = "De novo" });
        var attached = await manager.PutAsJsonAsync($"/finance/entries/{right}/receipt", new { fileId });
        var twice = await manager.PutAsJsonAsync($"/finance/entries/{right}/receipt", new { fileId });
        var unknownFile = await manager.PutAsJsonAsync($"/finance/entries/{wrong}/receipt", new { fileId = Guid.NewGuid() });
        var statement = await manager.GetFromJsonAsync<JsonElement>("/finance/statement?month=" + Today[..7]);

        Assert.Equal((HttpStatusCode.BadRequest, "finance.reason_required"), (noReason.StatusCode, await CodeOf(noReason)));
        Assert.Equal(HttpStatusCode.OK, voided.StatusCode);
        Assert.Equal((HttpStatusCode.Conflict, "finance.already_voided"), (again.StatusCode, await CodeOf(again)));
        Assert.Equal(HttpStatusCode.OK, attached.StatusCode);
        Assert.Equal((HttpStatusCode.Conflict, "finance.receipt_already_attached"), (twice.StatusCode, await CodeOf(twice)));
        Assert.Equal(HttpStatusCode.NotFound, unknownFile.StatusCode);
        Assert.Equal((500, 1, 1, 100), (statement.GetProperty("expenseCents").GetInt64(), statement.GetProperty("expenses").GetInt32(), statement.GetProperty("withReceipt").GetInt32(), statement.GetProperty("receiptPercent").GetInt32()));
        var listed = statement.GetProperty("entries").EnumerateArray().Single(e => e.GetProperty("id").GetGuid() == wrong);
        Assert.Equal((true, "Lançado em dobro"), (listed.GetProperty("voided").GetBoolean(), listed.GetProperty("voidReason").GetString()));
    }

    [Fact]
    public async Task The_statement_is_by_month_and_refuses_a_bad_month_or_a_future_date()
    {
        var (manager, _, _) = await NewCondoAsync();
        await manager.PostAsJsonAsync("/finance/entries", new { date = "2026-01-15", description = "Janeiro", category = "Fees", amountCents = 100 });
        await manager.PostAsJsonAsync("/finance/entries", new { date = "2026-01-31", description = "Fim de janeiro", category = "Fees", amountCents = 10 });
        await manager.PostAsJsonAsync("/finance/entries", new { date = "2026-02-01", description = "Fevereiro", category = "Fees", amountCents = 1 });

        var january = await manager.GetFromJsonAsync<JsonElement>("/finance/statement?month=2026-01");
        var bad = await manager.GetAsync("/finance/statement?month=janeiro");
        var future = await manager.PostAsJsonAsync("/finance/entries", new { date = "2999-01-01", description = "x", category = "Fees", amountCents = 1 });
        var badJson = await manager.PostAsync("/finance/entries", new StringContent("{", Encoding.UTF8, "application/json"));

        Assert.Equal((110, 2, "2026-01"), (january.GetProperty("incomeCents").GetInt64(), january.GetProperty("entries").GetArrayLength(), january.GetProperty("month").GetString()));
        Assert.True(january.GetProperty("receiptPercent").ValueKind == JsonValueKind.Null);
        Assert.Equal("Fim de janeiro", january.GetProperty("entries")[0].GetProperty("description").GetString());
        Assert.Equal((HttpStatusCode.BadRequest, "finance.invalid_month"), (bad.StatusCode, await CodeOf(bad)));
        Assert.Equal((HttpStatusCode.BadRequest, "finance.date_in_future"), (future.StatusCode, await CodeOf(future)));
        Assert.Equal(HttpStatusCode.BadRequest, badJson.StatusCode);
    }

    [Fact]
    public async Task A_hiring_gathers_quotes_and_the_choice_is_justified_when_it_is_not_the_cheapest_of_three()
    {
        var (manager, resident, _) = await NewCondoAsync();
        var id = await IdOf(await manager.PostAsJsonAsync("/finance/procurements", new { title = "Pintura da fachada", description = "Duas demãos." }));
        var fileId = await IdOf(await UploadAsync(manager, Pdf, "orcamento.pdf"));
        async Task<Guid> QuoteAsync(string supplier, long cents, Guid? file = null)
        {
            var response = await manager.PostAsJsonAsync($"/finance/procurements/{id}/quotes", new { supplier, amountCents = cents, notes = "", fileId = file });
            Assert.Equal(HttpStatusCode.Created, response.StatusCode);
            var body = await response.Content.ReadFromJsonAsync<JsonElement>();
            return body.GetProperty("quotes").EnumerateArray().Single(q => q.GetProperty("supplier").GetString() == supplier).GetProperty("id").GetGuid();
        }

        var cheap = await QuoteAsync("Tintas Sul", 1_500_000, fileId);
        var mid = await QuoteAsync("Pinta Bem", 1_800_000);
        var early = await manager.PutAsJsonAsync($"/finance/procurements/{id}/decision", new { quoteId = cheap });
        await QuoteAsync("Cores e Cia", 2_000_000);
        var unjustified = await manager.PutAsJsonAsync($"/finance/procurements/{id}/decision", new { quoteId = mid });
        var foreign = await manager.PutAsJsonAsync($"/finance/procurements/{id}/decision", new { quoteId = Guid.NewGuid(), justification = "x" });
        var decided = await manager.PutAsJsonAsync($"/finance/procurements/{id}/decision", new { quoteId = mid, justification = "Garantia de cinco anos." });
        var late = await manager.PostAsJsonAsync($"/finance/procurements/{id}/quotes", new { supplier = "Atrasado", amountCents = 1 });
        var seen = await resident.GetFromJsonAsync<JsonElement>($"/finance/procurements/{id}");
        var list = await resident.GetFromJsonAsync<JsonElement>("/finance/procurements");

        Assert.Equal((HttpStatusCode.BadRequest, "finance.justification_required"), (early.StatusCode, await CodeOf(early)));
        Assert.Equal((HttpStatusCode.BadRequest, "finance.justification_required"), (unjustified.StatusCode, await CodeOf(unjustified)));
        Assert.Equal((HttpStatusCode.BadRequest, "finance.quote_not_found"), (foreign.StatusCode, await CodeOf(foreign)));
        Assert.Equal(HttpStatusCode.OK, decided.StatusCode);
        Assert.Equal((HttpStatusCode.Conflict, "finance.already_decided"), (late.StatusCode, await CodeOf(late)));
        Assert.Equal(("Decided", mid, "Garantia de cinco anos.", 3), (seen.GetProperty("status").GetString(), seen.GetProperty("chosenQuoteId").GetGuid(), seen.GetProperty("justification").GetString(), seen.GetProperty("requiredQuotes").GetInt32()));
        Assert.Equal(["Tintas Sul", "Pinta Bem", "Cores e Cia"], seen.GetProperty("quotes").EnumerateArray().Select(q => q.GetProperty("supplier").GetString()));
        Assert.Equal(fileId, seen.GetProperty("quotes")[0].GetProperty("fileId").GetGuid());
        Assert.Equal(3, Assert.Single(list.EnumerateArray()).GetProperty("quotes").GetArrayLength());
    }

    [Fact]
    public async Task In_a_building_with_parts_each_person_reads_the_general_account_and_the_account_of_the_own_part()
    {
        var (managerEmail, homeEmail, shopEmail) = (Mail("sindico"), Mail("morador"), Mail("lojista"));
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Partes", managerEmail);
        await api.AddMemberAsync(condoId, homeEmail, Role.Resident);
        await api.AddMemberAsync(condoId, shopEmail, Role.Resident);
        var (manager, home, shop) = (await api.LoginAsync(managerEmail), await api.LoginAsync(homeEmail), await api.LoginAsync(shopEmail));
        await ApiFixture.SetPartsAsync(manager, "Comercial", "Residencial");
        await manager.PostAsJsonAsync("/units", new { part = "Residencial", numbers = new[] { "101" } });
        await manager.PostAsJsonAsync("/units", new { part = "comercial", numbers = new[] { "101" } });
        var units = (await manager.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray().ToList();
        Guid UnitOf(string part) => units.Single(u => u.GetProperty("part").GetString() == part).GetProperty("id").GetGuid();
        async Task<Guid> Me(HttpClient client) => Guid.Parse((await client.GetFromJsonAsync<JsonElement>("/me")).GetProperty("userId").GetString()!);
        await manager.PutAsJsonAsync($"/units/{UnitOf("RESIDENCIAL")}/residents/{await Me(home)}", new { kind = "Owner" });
        await manager.PutAsJsonAsync($"/units/{UnitOf("COMERCIAL")}/residents/{await Me(shop)}", new { kind = "Owner" });

        var shopReceipt = await IdOf(await UploadAsync(manager, Pdf));
        await manager.PostAsJsonAsync("/finance/entries", new { date = Today, description = "Portaria", category = "Security", amountCents = 1000 });
        await manager.PostAsJsonAsync("/finance/entries", new { date = Today, description = "Jardim", category = "Maintenance", amountCents = 200, account = "residencial" });
        await manager.PostAsJsonAsync("/finance/entries", new { date = Today, description = "Vitrine", category = "Maintenance", amountCents = 30, account = "Comercial", receiptFileId = shopReceipt });
        var unknown = await manager.PostAsJsonAsync("/finance/entries", new { date = Today, description = "Rampa", category = "Works", amountCents = 5, account = "Garagem" });

        var forManager = await manager.GetFromJsonAsync<JsonElement>("/finance/statement");
        var forHome = await home.GetFromJsonAsync<JsonElement>("/finance/statement");
        var forShop = await shop.GetFromJsonAsync<JsonElement>("/finance/statement");
        static string[] Names(JsonElement s) => [.. s.GetProperty("entries").EnumerateArray().Select(e => e.GetProperty("description").GetString()!).Order()];
        static string[] Accounts(JsonElement s) => [.. s.GetProperty("accounts").EnumerateArray().Select(a => a.GetString()!)];

        Assert.Equal("finance.unknown_account", await CodeOf(unknown));
        Assert.Equal(["Jardim", "Portaria", "Vitrine"], Names(forManager));
        Assert.Equal(["COMERCIAL", "RESIDENCIAL"], Accounts(forManager));
        Assert.Equal(1230, forManager.GetProperty("expenseCents").GetInt64());
        Assert.Equal(["Jardim", "Portaria"], Names(forHome));
        Assert.Equal(["RESIDENCIAL"], Accounts(forHome));
        Assert.Equal(1200, forHome.GetProperty("expenseCents").GetInt64());
        Assert.Equal(["Portaria", "Vitrine"], Names(forShop));
        Assert.Equal(1030, forShop.GetProperty("expenseCents").GetInt64());
        // The receipt commitment is of the whole building for everyone: 1 of 3 expenses.
        Assert.Equal((3, 1, 33), (forHome.GetProperty("expenses").GetInt32(), forHome.GetProperty("withReceipt").GetInt32(), forHome.GetProperty("receiptPercent").GetInt32()));
        Assert.Equal(HttpStatusCode.OK, (await shop.GetAsync($"/finance/files/{shopReceipt}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await home.GetAsync($"/finance/files/{shopReceipt}")).StatusCode);
        Assert.Equal("RESIDENCIAL", (await home.GetFromJsonAsync<JsonElement>("/my/units")).EnumerateArray().Single().GetProperty("part").GetString());
    }
}
