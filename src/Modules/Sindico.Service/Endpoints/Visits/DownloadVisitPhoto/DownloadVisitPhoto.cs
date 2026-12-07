using Sindico.Common.Endpoints;
using Sindico.Common.Files;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Service.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Service.Endpoints.Visits.DownloadVisitPhoto;

public sealed class DownloadVisitPhoto : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/service/visits/{id:guid}/photos/{photoId:guid}", Handle).RequirePermission(Permissions.ServiceRead).WithTags("Service");

    /// <summary>
    ///     Returns a photo of a visit.
    /// </summary>
    /// <remarks>
    ///     The content type is the one found when the photo was stored, and the browser is told not to guess another.
    /// </remarks>
    private static async Task<IResult> Handle(Guid id, Guid photoId, AppDbContext db, IFileStore store, HttpContext http, CancellationToken ct)
    {
        var photo = await db.Set<VisitPhoto>().AsNoTracking().FirstOrDefaultAsync(p => p.Id == photoId && p.VisitId == id, ct);
        var content = photo is null ? null : store.OpenRead(FileRules.StorageKey(photo.CondoId, photo.Id));
        if (photo is null || content is null) return ServiceErrors.PhotoNotFound.ToProblem(http);

        http.Response.Headers.XContentTypeOptions = "nosniff";
        http.Response.Headers.CacheControl = "private, no-store";
        return Results.File(content, photo.ContentType, photo.FileName);
    }
}
