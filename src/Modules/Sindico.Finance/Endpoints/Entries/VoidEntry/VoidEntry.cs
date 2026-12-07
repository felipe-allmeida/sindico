using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Finance.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Finance.Endpoints.Entries.VoidEntry;

public sealed record VoidEntryRequest(string? Reason);

public sealed class VoidEntry : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/finance/entries/{id:guid}/void", Handle).RequirePermission(Permissions.FinanceWrite).WithTags("Finance");

    /// <summary>
    ///     Cancels a wrong entry, which stays in the statement with the reason.
    /// </summary>
    private static async Task<IResult> Handle(
        Guid id, VoidEntryRequest request, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, HttpContext http,
        CancellationToken ct)
    {
        var entry = await db.Set<LedgerEntry>().FirstOrDefaultAsync(e => e.Id == id, ct);
        if (entry is null) return FinanceErrors.EntryNotFound.ToProblem(http);
        if (entry.Void(request.Reason, session.UserId(), clock.GetUtcNow()) is { } error) return error.ToProblem(http);

        await db.SaveChangesAsync(ct);
        return Results.Ok(EntryResponse.From(entry));
    }
}
