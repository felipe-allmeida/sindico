using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Service;
using Sindico.Finance.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Finance.Endpoints.Procurements.DecideProcurement;

public sealed record DecideProcurementRequest(Guid QuoteId, string? Justification);

public sealed class DecideProcurement : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/finance/procurements/{id:guid}/decision", Handle).RequirePermission(Permissions.FinanceWrite).WithTags("Finance");

    /// <summary>
    ///     Chooses one of the quotes of a hiring and closes it.
    /// </summary>
    /// <remarks>
    ///     With fewer than three quotes, or when the chosen quote is not the cheapest, the justification is required.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid id, DecideProcurementRequest request, AppDbContext db, IServiceTerms contract, TimeProvider clock, ClaimsPrincipal session,
        HttpContext http, CancellationToken ct)
    {
        var procurement = await db.Set<Procurement>().FirstOrDefaultAsync(p => p.Id == id, ct);
        if (procurement is null) return FinanceErrors.ProcurementNotFound.ToProblem(http);

        var quotes = await db.Set<Quote>().Where(q => q.ProcurementId == id).ToListAsync(ct);
        var required = (await contract.CurrentAsync(ct)).RequiredQuotes;
        if (procurement.Decide(quotes, request.QuoteId, request.Justification, session.UserId(), clock.GetUtcNow(), required) is { } error)
            return error.ToProblem(http);

        await db.SaveChangesAsync(ct);
        return Results.Ok(ProcurementResponse.From(procurement, quotes, required));
    }
}
