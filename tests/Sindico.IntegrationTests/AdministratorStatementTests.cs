using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Identity.Domain;
using Sindico.UnitTests.Support;

namespace Sindico.IntegrationTests;

/// <summary>
///     Imports invented statements in the two layouts the administrator of the pilot building exports.
/// </summary>
[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class AdministratorStatementTests(ApiFixture api)
{
    /// <summary>
    ///     The first day of last month in the Brasília calendar, so no line is ever in the future.
    /// </summary>
    private static readonly DateOnly Month = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(-3)).AddDays(1 - DateTime.UtcNow.AddHours(-3).Day).AddMonths(-1);
    private static readonly DateOnly Before = Month.AddMonths(-1);

    private static string Text(DateOnly month) => month.ToString("yyyy-MM");
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private static AdminLine[] Lines(DateOnly month, decimal energy) =>
    [
        new(3, "CONDOMINIO", $"AP 101 (RES)-{month:MM/yyyy}", Credit: 500.00m),
        new(4, "CONDOMINIO", $"AP 102 (RES)-{month:MM/yyyy}", Credit: 500.00m),
        new(5, "MULTA", $"AP 102 (RES)-{month:MM/yyyy}", Credit: 12.50m),
        new(10, "RECEBIDO", "ALUGUEL SALAO DE FESTAS", Credit: 180.00m),
        new(22, "ENERGIA ELETRICA", $"NR. DOC: 555 {month:MM/yyyy} LUZ DO VALE", Debit: energy),
    ];

    private static async Task<HttpResponseMessage> SendAsync(HttpClient client, bool confirm, byte[] file, string account, string name = "extrato.xlsx")
    {
        using var form = new MultipartFormDataContent { { new StringContent(account), "account" } };
        var part = new ByteArrayContent(file);
        part.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        form.Add(part, "file", name);
        return await client.PostAsync(confirm ? "/finance/imports" : "/finance/imports/preview", form);
    }

    private static async Task<JsonElement> Json(HttpResponseMessage response) => await response.Content.ReadFromJsonAsync<JsonElement>();
    private static async Task<string?> CodeOf(HttpResponseMessage response) => (await Json(response)).GetProperty("error_code").GetString();
    private static long? Cents(JsonElement element, string name) => element.GetProperty(name).ValueKind == JsonValueKind.Null ? null : element.GetProperty(name).GetInt64();

    private async Task<(HttpClient Manager, HttpClient Home)> NewBuildingAsync()
    {
        var (managerEmail, homeEmail) = (Mail("sindico"), Mail("morador"));
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Painel", managerEmail);
        await api.AddMemberAsync(condoId, homeEmail, Role.Resident);
        var (manager, home) = (await api.LoginAsync(managerEmail), await api.LoginAsync(homeEmail));
        await manager.PostAsJsonAsync("/units", new { part = "Residencial", numbers = new[] { "101" } });
        var unit = (await manager.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray().Single().GetProperty("id").GetGuid();
        var me = Guid.Parse((await home.GetFromJsonAsync<JsonElement>("/me")).GetProperty("userId").GetString()!);
        await manager.PutAsJsonAsync($"/units/{unit}/residents/{me}", new { kind = "Owner" });
        return (manager, home);
    }

    [Fact]
    public async Task Two_months_of_the_panel_come_in_with_the_balance_carried_over_and_the_bill_that_doubled_pointed_out()
    {
        var (manager, _) = await NewBuildingAsync();

        var first = await SendAsync(manager, true, AdministratorFiles.Panel(Before, 10_000.00m, Lines(Before, 4_200.00m), late: 700.00m), "Residencial");
        var preview = await Json(await SendAsync(manager, false, AdministratorFiles.Panel(Month, 6_992.50m, Lines(Month, 8_900.00m), late: 815.40m), "Residencial"));
        var second = await SendAsync(manager, true, AdministratorFiles.Panel(Month, 6_992.50m, Lines(Month, 8_900.00m), late: 815.40m), "Residencial");
        var summary = await manager.GetFromJsonAsync<JsonElement>($"/finance/summary?month={Text(Month)}");
        var panel = (await manager.GetFromJsonAsync<JsonElement>("/finance/panel")).GetProperty("accounts").EnumerateArray()
            .Single(a => a.GetProperty("account").GetString() == "RESIDENCIAL");

        Assert.Equal((HttpStatusCode.Created, HttpStatusCode.Created), (first.StatusCode, second.StatusCode));
        Assert.Equal(("CurrentAccount", Text(Month), 5, 5), (preview.GetProperty("book").GetString(), preview.GetProperty("month").GetString(),
            preview.GetProperty("new").GetInt32(), preview.GetProperty("fileLines").GetInt32()));
        Assert.Equal((699_250L, 699_250L), (Cents(preview, "openingBalanceCents"), Cents(preview, "previousClosingCents")));
        Assert.Equal((119_250L, 890_000L), (summary.GetProperty("incomeCents").GetInt64(), summary.GetProperty("expenseCents").GetInt64()));
        var finding = Assert.Single(summary.GetProperty("findings").EnumerateArray());
        Assert.Equal(("AboveAverage", 890_000L, 420_000L), (finding.GetProperty("kind").GetString(), Cents(finding, "amountCents"), Cents(finding, "referenceCents")));
        Assert.Equal((-71_500L, 81_540L), (Cents(panel, "balanceCents"), Cents(panel, "delinquencyCents")));
    }

    [Fact]
    public async Task What_each_unit_paid_reaches_a_resident_only_as_a_count_and_a_sum()
    {
        var (manager, home) = await NewBuildingAsync();
        await SendAsync(manager, true, AdministratorFiles.Panel(Month, 0, Lines(Month, 300.00m)), "Residencial");

        var team = await manager.GetFromJsonAsync<JsonElement>($"/finance/statement?month={Text(Month)}");
        var resident = await home.GetFromJsonAsync<JsonElement>($"/finance/statement?month={Text(Month)}");
        string[] Shown(JsonElement statement) => [.. statement.GetProperty("entries").EnumerateArray().Select(e => e.GetProperty("description").GetString()!).Order()];

        Assert.Equal(5, Shown(team).Length);
        Assert.Empty(team.GetProperty("unitPayments").EnumerateArray());
        Assert.Equal(2, Shown(resident).Length);
        Assert.DoesNotContain(Shown(resident), d => d.Contains("AP 10", StringComparison.Ordinal));
        var paid = Assert.Single(resident.GetProperty("unitPayments").EnumerateArray());
        Assert.Equal(("RESIDENCIAL", 3, 101_250L), (paid.GetProperty("account").GetString(), paid.GetProperty("count").GetInt32(), paid.GetProperty("cents").GetInt64()));
        Assert.Equal(team.GetProperty("incomeCents").GetInt64(), resident.GetProperty("incomeCents").GetInt64());
    }

    [Fact]
    public async Task An_opening_balance_that_differs_from_the_month_before_is_shown_and_does_not_block_the_import()
    {
        var (manager, _) = await NewBuildingAsync();
        await SendAsync(manager, true, AdministratorFiles.Panel(Before, 10_000.00m, Lines(Before, 4_200.00m)), "Residencial");

        var response = await SendAsync(manager, true, AdministratorFiles.Panel(Month, 5_000.00m, Lines(Month, 4_300.00m)), "Residencial");
        var import = await Json(response);
        var other = await Json(await SendAsync(manager, false, AdministratorFiles.Panel(Month, 5_000.00m, Lines(Month, 4_300.00m)), ""));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.Equal((500_000L, 699_250L), (Cents(import, "openingBalanceCents"), Cents(import, "previousClosingCents")));
        Assert.Equal((500_000L, null), (Cents(other, "openingBalanceCents"), Cents(other, "previousClosingCents")));
    }

    [Fact]
    public async Task The_reserve_fund_brings_only_its_balance_and_only_once()
    {
        var (manager, _) = await NewBuildingAsync();
        AdminLine[] fund = [new(3, "FUNDO RESERVA", $"AP 101 (RES)-{Month:MM/yyyy}", Credit: 25.00m), new(28, "RENDIMENTOS FINANCEIROS", "", Credit: 40.00m)];
        var file = AdministratorFiles.Panel(Month, 8_000.00m, fund, "FUNDO DE RESERVA");

        var imported = await SendAsync(manager, true, file, "Residencial");
        var again = await SendAsync(manager, true, file, "Residencial");
        var statement = await manager.GetFromJsonAsync<JsonElement>($"/finance/statement?month={Text(Month)}");
        var panel = (await manager.GetFromJsonAsync<JsonElement>("/finance/panel")).GetProperty("accounts").EnumerateArray()
            .Single(a => a.GetProperty("account").GetString() == "RESIDENCIAL");
        var import = await Json(imported);

        Assert.Equal(HttpStatusCode.Created, imported.StatusCode);
        Assert.Equal(("ReserveFund", 0, 2, 806_500L), (import.GetProperty("book").GetString(), import.GetProperty("new").GetInt32(),
            import.GetProperty("fileLines").GetInt32(), Cents(import, "reserveFundCents")));
        Assert.Equal((HttpStatusCode.Conflict, "finance.nothing_to_import"), (again.StatusCode, await CodeOf(again)));
        Assert.Empty(statement.GetProperty("entries").EnumerateArray());
        Assert.Equal((806_500L, null), (Cents(panel, "reserveFundCents"), Cents(panel, "balanceCents")));
    }

    [Fact]
    public async Task A_file_that_does_not_add_up_or_is_of_another_book_is_refused_with_nothing_recorded()
    {
        var (manager, _) = await NewBuildingAsync();

        var wrong = await SendAsync(manager, true, AdministratorFiles.Panel(Month, 0, Lines(Month, 300.00m), declaredDebit: 300.01m), "Residencial");
        var other = await SendAsync(manager, true, AdministratorFiles.Panel(Month, 0, Lines(Month, 300.00m), "FUNDO ENXOVAL"), "Residencial");
        var statement = await manager.GetFromJsonAsync<JsonElement>($"/finance/statement?month={Text(Month)}");

        Assert.False(wrong.IsSuccessStatusCode);
        Assert.Equal("finance.statement_totals_mismatch", await CodeOf(wrong));
        Assert.Equal("finance.statement_book_unsupported", await CodeOf(other));
        Assert.Empty(statement.GetProperty("entries").EnumerateArray());
    }

    [Fact]
    public async Task The_closed_statement_in_pdf_comes_in_for_the_general_account_with_its_negative_balance()
    {
        var (manager, home) = await NewBuildingAsync();
        AdminLine[] lines =
        [
            new(12, "DESPESAS DE CARTÓRIO", "NR. DOC: 0001999 REGISTRO DA ATA DA ASSEMBLEIA CARTORIO INVENTADO DE NOTAS", Debit: 208.40m),
            new(28, "CREDITO DE IMPOSTOS RETIDOS", "NF", Credit: 39.58m),
            new(28, "SINDICO PROFISSIONAL", "ADM", Debit: 3_000.00m),
        ];
        var file = AdministratorFiles.Balance("EDIFÍCIO PAINEL (INVENTADO)", Month, -1_000.00m, lines, open: 150.00m, breakAfter: 2);

        var imported = await SendAsync(manager, true, file, "", "balancete.pdf");
        var again = await SendAsync(manager, true, file, "", "balancete.pdf");
        var import = await Json(imported);
        var resident = await home.GetFromJsonAsync<JsonElement>($"/finance/statement?month={Text(Month)}");
        var general = (await home.GetFromJsonAsync<JsonElement>("/finance/panel")).GetProperty("accounts").EnumerateArray()
            .Single(a => a.GetProperty("account").GetString() == "");

        Assert.Equal(HttpStatusCode.Created, imported.StatusCode);
        Assert.Equal((3, "EDIFÍCIO PAINEL (INVENTADO)", -416_882L, 15_000L, -100_000L),
            (import.GetProperty("new").GetInt32(), import.GetProperty("fileAccount").GetString(), Cents(import, "closingBalanceCents"),
                Cents(import, "delinquencyCents"), Cents(import, "openingBalanceCents")));
        Assert.Equal(HttpStatusCode.Conflict, again.StatusCode);
        Assert.Equal((3_958L, 320_840L, 3), (resident.GetProperty("incomeCents").GetInt64(), resident.GetProperty("expenseCents").GetInt64(), resident.GetProperty("entries").GetArrayLength()));
        Assert.Equal((-416_882L, 15_000L), (Cents(general, "balanceCents"), Cents(general, "delinquencyCents")));
    }
}
