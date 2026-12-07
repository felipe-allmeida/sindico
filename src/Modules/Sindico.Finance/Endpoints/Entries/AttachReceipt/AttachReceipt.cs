using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Finance.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Finance.Endpoints.Entries.AttachReceipt;

public sealed record AttachReceiptRequest(Guid FileId);

public sealed class AttachReceipt : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/finance/entries/{id:guid}/receipt", Handle).RequirePermission(Permissions.FinanceWrite).WithTags("Finance");

    /// <summary>
    ///     Attaches the receipt to an expense that was recorded without one.
    /// </summary>
    private static async Task<IResult> Handle(Guid id, AttachReceiptRequest request, AppDbContext db, HttpContext http, CancellationToken ct)
    {
        var entry = await db.Set<LedgerEntry>().FirstOrDefaultAsync(e => e.Id == id, ct);
        if (entry is null) return FinanceErrors.EntryNotFound.ToProblem(http);
        if (!await db.FileExistsAsync(request.FileId, ct)) return FinanceErrors.FileNotFound.ToProblem(http);
        if (entry.AttachReceipt(request.FileId) is { } error) return error.ToProblem(http);

        await db.SaveChangesAsync(ct);
        return Results.Ok(EntryResponse.From(entry));
    }
}
