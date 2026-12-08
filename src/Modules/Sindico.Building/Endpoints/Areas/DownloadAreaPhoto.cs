using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Files;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Areas;

public sealed class DownloadAreaPhoto : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/building/areas/{id:guid}/photos/{photoId:guid}/file", Handle).RequirePermission(Permissions.BuildingRead).WithTags("Building");

    /// <summary>
    ///     Returns a photo of a common area that was not removed.
    /// </summary>
    /// <remarks>
    ///     The content type is the one found when the photo was stored, and the browser is told not to guess another.
    /// </remarks>
    private static async Task<IResult> Handle(Guid id, Guid photoId, AppDbContext db, IFileStore store, HttpContext http, CancellationToken ct)
    {
        var listed = await db.Set<CommonArea>().AnyAsync(a => a.Id == id && a.RemovedAt == null, ct);
        var photo = listed ? await db.Set<AreaPhoto>().AsNoTracking().FirstOrDefaultAsync(p => p.Id == photoId && p.AreaId == id, ct) : null;
        var content = photo is null ? null : store.OpenRead(FileRules.StorageKey(photo.CondoId, photo.Id));
        if (photo is null || content is null) return BuildingErrors.AttachmentNotFound.ToProblem(http);

        http.Response.Headers.XContentTypeOptions = "nosniff";
        http.Response.Headers.CacheControl = "private, no-store";
        return Results.File(content, photo.ContentType, photo.FileName);
    }
}
