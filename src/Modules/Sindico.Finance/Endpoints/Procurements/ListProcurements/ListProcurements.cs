using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Service;
using Sindico.Finance.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Finance.Endpoints.Procurements.ListProcurements;

public sealed class ListProcurements : IEndpoint
{
    public const int MaxItems = 100;

    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/finance/procurements", Handle).RequirePermission(Permissions.FinanceRead).WithTags("Finance");

    /// <summary>
    ///     Returns the most recent hirings of the condo with their quotes, newest first.
    /// </summary>
    private static async Task<IResult> Handle(AppDbContext db, IServiceTerms contract, CancellationToken ct)
    {
        var procurements = await db.Set<Procurement>().AsNoTracking()
            .OrderByDescending(p => p.CreatedAt).Take(MaxItems).ToListAsync(ct);
        var ids = procurements.Select(p => p.Id).ToList();
        var quotes = (await db.Set<Quote>().AsNoTracking().Where(q => ids.Contains(q.ProcurementId)).ToListAsync(ct))
            .ToLookup(q => q.ProcurementId);

        var required = (await contract.CurrentAsync(ct)).RequiredQuotes;
        return Results.Ok(procurements.Select(p => ProcurementResponse.From(p, quotes[p.Id], required)));
    }
}
