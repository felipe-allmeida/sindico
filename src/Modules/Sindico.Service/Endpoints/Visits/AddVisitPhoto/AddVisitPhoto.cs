using Sindico.Common.Endpoints;
using Sindico.Common.Files;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Service.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Service.Endpoints.Visits.AddVisitPhoto;

public sealed class AddVisitPhoto : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/service/visits/{id:guid}/photos", Handle).RequirePermission(Permissions.ServiceWrite).DisableAntiforgery().WithTags("Service");

    /// <summary>
    ///     Stores a photo of a visit, sent as a form with the file.
    /// </summary>
    /// <remarks>
    ///     The session comes in the <c>Authorization</c> header and never in a cookie, so there is no forgery token
    ///     to check. Only JPEG, PNG and WebP are accepted, recognized by the first bytes of the file.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid id, IFormFile? file, AppDbContext db, IFileStore store, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var visit = await db.Set<Visit>().FirstOrDefaultAsync(v => v.Id == id, ct);
        if (visit is null) return ServiceErrors.VisitNotFound.ToProblem(http);
        if (file is null) return ServiceErrors.PhotoRequired.ToProblem(http);

        await using var content = file.OpenReadStream();
        var header = new byte[FileRules.HeaderLength];
        var read = await content.ReadAtLeastAsync(header, header.Length, throwOnEndOfStream: false, ct);
        var existing = await db.Set<VisitPhoto>().CountAsync(p => p.VisitId == id, ct);
        var added = visit.AddPhoto(existing, file.FileName, header.AsSpan(0, read), file.Length, clock.GetUtcNow());
        if (!added.IsSuccess) return added.Error!.ToProblem(http);
        var photo = added.Value!;

        content.Position = 0;
        await store.SaveAsync(FileRules.StorageKey(visit.CondoId, photo.Id), content, ct);
        db.Add(photo);
        await db.SaveChangesAsync(ct);
        return Results.Created($"/service/visits/{id}/photos/{photo.Id}", PhotoResponse.From(photo));
    }
}
