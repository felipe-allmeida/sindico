using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Sindico.Persistence.Migrations;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.IntegrationTests;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class ObligationCatalogTests(ApiFixture api)
{
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";
    private DateOnly Today => api.Today;
    private static string Iso(DateOnly date) => date.ToString("yyyy-MM-dd");

    private async Task<(Guid CondoId, HttpClient Manager, HttpClient Resident)> NewCondoAsync()
    {
        var (managerEmail, residentEmail) = (Mail("sindico"), Mail("morador"));
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Catálogo", managerEmail);
        await api.AddMemberAsync(condoId, residentEmail, Role.Resident);
        return (condoId, await api.LoginAsync(managerEmail), await api.LoginAsync(residentEmail));
    }

    private static async Task<Guid> CreateAsync(HttpClient client, string title, DateOnly due)
    {
        var response = await client.PostAsJsonAsync("/building/obligations",
            new { title, category = "Inspection", dueDate = Iso(due), recurrenceMonths = 12, notes = "" });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    private sealed record LinkRow(string Title, string? CatalogKey, DateTimeOffset? ClosedAt, DateOnly? DueDate);

    [Fact]
    public async Task Old_standard_list_obligations_are_linked_to_the_catalog()
    {
        var (condoId, manager, _) = await NewCondoAsync();
        await CreateAsync(manager, "Seguro do prédio", Today.AddDays(40));
        await CreateAsync(manager, "seguro do prédio", Today.AddDays(10));
        await CreateAsync(manager, "Limpeza das caixas d'água", Today.AddDays(90));
        await CreateAsync(manager, "AVCB (alvará dos bombeiros)", Today.AddDays(300));
        await CreateAsync(manager, "Vistoria do telhado", Today.AddDays(20));
        var cancelled = await CreateAsync(manager, "Dedetização", Today.AddDays(5));
        Assert.Equal(HttpStatusCode.OK,
            (await manager.PutAsJsonAsync($"/building/obligations/{cancelled}/cancel", new { reason = "Contrato novo." })).StatusCode);

        await using var scope = api.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await using var transaction = await db.Database.BeginTransactionAsync();
        await db.Database.ExecuteSqlRawAsync(_20261217230949_ObligationCatalog.LinkStandardList);
        var rows = await db.Database.SqlQuery<LinkRow>(
                $"SELECT title, catalog_key, closed_at, due_date FROM obligations WHERE condo_id = {condoId}")
            .ToListAsync();
        await transaction.RollbackAsync();

        string? KeyOf(string title, DateOnly due) => rows.Single(r => r.Title == title && r.DueDate == due).CatalogKey;
        Assert.Equal("building-insurance", KeyOf("seguro do prédio", Today.AddDays(10)));
        Assert.Null(KeyOf("Seguro do prédio", Today.AddDays(40)));
        Assert.Equal("water-tank", KeyOf("Limpeza das caixas d'água", Today.AddDays(90)));
        Assert.Equal("fire-permit", KeyOf("AVCB (alvará dos bombeiros)", Today.AddDays(300)));
        Assert.Null(KeyOf("Vistoria do telhado", Today.AddDays(20)));
        Assert.Null(KeyOf("Dedetização", Today.AddDays(5)));
    }
}
