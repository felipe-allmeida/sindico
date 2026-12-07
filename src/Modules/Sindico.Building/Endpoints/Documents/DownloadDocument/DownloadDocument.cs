using System.Security.Claims;
using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Sindico.Common.Files;

namespace Sindico.Building.Endpoints.Documents.DownloadDocument;

public sealed class DownloadDocument : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/building/documents/{id:guid}/file", Handle).RequirePermission(Permissions.BuildingRead).WithTags("Building");

    /// <summary>
    ///     Returns the file of a document of the building.
    /// </summary>
    /// <remarks>
    ///     The content type is the one found when the file was stored, and the browser is told not to guess another.
    /// </remarks>
    private static async Task<IResult> Handle(Guid id, AppDbContext db, IFileStore store, HttpContext http, CancellationToken ct)
    {
        var document = await db.Set<Document>().AsNoTracking().FirstOrDefaultAsync(d => d.Id == id && d.RemovedAt == null, ct);
        var content = document is null ? null : store.OpenRead(FileRules.StorageKey(document.CondoId, document.Id));
        if (document is null || content is null) return BuildingErrors.DocumentNotFound.ToProblem(http);

        http.Response.Headers.XContentTypeOptions = "nosniff";
        http.Response.Headers.CacheControl = "private, no-store";
        return Results.File(content, document.ContentType, document.FileName);
    }
}
