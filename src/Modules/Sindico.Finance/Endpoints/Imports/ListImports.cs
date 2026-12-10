using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Finance.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Finance.Endpoints.Imports;

public sealed record ImportSummaryResponse(
    Guid Id, string Account, string FileName, DateOnly FirstDate, DateOnly LastDate, int Entries, DateTimeOffset ImportedAt);

public sealed class ListImports : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/finance/imports", Handle).RequirePermission(Permissions.FinanceWrite).WithTags("Finance");

    /// <summary>
    ///     Returns the latest statements imported, newest first.
    /// </summary>
    private static async Task<IResult> Handle(AppDbContext db, CancellationToken ct)
    {
        var imports = await db.Set<StatementImport>().AsNoTracking().OrderByDescending(i => i.ImportedAt).Take(30).ToListAsync(ct);
        return Results.Ok(imports.Select(i => new ImportSummaryResponse(i.Id, i.Account, i.FileName, i.FirstDate, i.LastDate, i.Entries, i.ImportedAt)));
    }
}
