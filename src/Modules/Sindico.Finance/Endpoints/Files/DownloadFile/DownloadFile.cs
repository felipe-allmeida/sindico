using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Files;
using Sindico.Common.Security;
using Sindico.Finance.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Finance.Endpoints.Files.DownloadFile;

public sealed class DownloadFile : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/finance/files/{id:guid}", Handle).RequirePermission(Permissions.FinanceRead).WithTags("Finance");

    /// <summary>
    ///     Returns a receipt or a quote document of the condo.
    /// </summary>
    /// <remarks>
    ///     Every person of the condo can read it, because the accounts are open, except the receipt of an entry of
    ///     a part the person has no unit in, which answers as not found. The content type is the one found
    ///     when the file was stored, and the browser is told not to guess another.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid id, AppDbContext db, IFileStore store, IPartDirectory parts, ClaimsPrincipal session, HttpContext http,
        CancellationToken ct)
    {
        var readable = await session.ReadablePartsAsync(parts, ct);
        var accounts = await db.Set<LedgerEntry>().AsNoTracking().Where(e => e.ReceiptFileId == id).Select(e => e.Account).ToListAsync(ct);
        if (accounts.Count > 0 && !accounts.Any(readable.Reads)) return FinanceErrors.FileNotFound.ToProblem(http);

        var file = await db.Set<StoredFile>().AsNoTracking().FirstOrDefaultAsync(f => f.Id == id, ct);
        var content = file is null ? null : store.OpenRead(StoredFile.StorageKey(file.CondoId, file.Id));
        if (file is null || content is null) return FinanceErrors.FileNotFound.ToProblem(http);

        http.Response.Headers.XContentTypeOptions = "nosniff";
        http.Response.Headers.CacheControl = "private, no-store";
        return Results.File(content, file.ContentType, file.Name);
    }
}
