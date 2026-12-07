using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Service;
using Sindico.Finance.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Finance.Endpoints.Procurements.GetProcurement;

public sealed class GetProcurement : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/finance/procurements/{id:guid}", Handle).RequirePermission(Permissions.FinanceRead).WithTags("Finance");

    /// <summary>
    ///     Returns a hiring with its quotes, cheapest first.
    /// </summary>
    private static async Task<IResult> Handle(Guid id, AppDbContext db, IServiceTerms contract, HttpContext http, CancellationToken ct)
    {
        var procurement = await db.Set<Procurement>().AsNoTracking().FirstOrDefaultAsync(p => p.Id == id, ct);
        if (procurement is null) return FinanceErrors.ProcurementNotFound.ToProblem(http);

        var quotes = await db.Set<Quote>().AsNoTracking().Where(q => q.ProcurementId == id).ToListAsync(ct);
        return Results.Ok(ProcurementResponse.From(procurement, quotes, (await contract.CurrentAsync(ct)).RequiredQuotes));
    }
}
