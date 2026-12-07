using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Service;
using Sindico.Finance.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Finance.Endpoints.Procurements.AddQuote;

public sealed record AddQuoteRequest(string? Supplier, long AmountCents, string? Notes, Guid? FileId);

public sealed class AddQuote : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/finance/procurements/{id:guid}/quotes", Handle).RequirePermission(Permissions.FinanceWrite).WithTags("Finance");

    /// <summary>
    ///     Adds the quote of a supplier to a hiring that is not decided yet.
    /// </summary>
    private static async Task<IResult> Handle(
        Guid id, AddQuoteRequest request, AppDbContext db, IServiceTerms contract, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var procurement = await db.Set<Procurement>().FirstOrDefaultAsync(p => p.Id == id, ct);
        if (procurement is null) return FinanceErrors.ProcurementNotFound.ToProblem(http);

        var quotes = await db.Set<Quote>().Where(q => q.ProcurementId == id).ToListAsync(ct);
        var added = procurement.AddQuote(quotes.Count, request.Supplier, request.AmountCents, request.Notes, request.FileId, clock.GetUtcNow());
        if (!added.IsSuccess) return added.Error!.ToProblem(http);
        if (!await db.FileExistsAsync(request.FileId, ct)) return FinanceErrors.FileNotFound.ToProblem(http);

        db.Add(added.Value!);
        await db.SaveChangesAsync(ct);
        return Results.Created($"/finance/procurements/{id}", ProcurementResponse.From(procurement, [.. quotes, added.Value!], (await contract.CurrentAsync(ct)).RequiredQuotes));
    }
}
