using Sindico.Building.Domain;
using Sindico.Building.Infrastructure;
using Sindico.Common.Endpoints;
using Sindico.Common.Files;
using Sindico.Common.Security;
using Sindico.Common.Tenancy;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Areas;

public sealed class AddAreaPhotos : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/building/areas/{id:guid}/photos", Handle).RequirePermission(Permissions.BuildingWrite).DisableAntiforgery().WithTags("Building");

    /// <summary>
    ///     Adds photos to a common area, sent as a form. An area takes at most six.
    /// </summary>
    /// <remarks>
    ///     Only JPEG, PNG and WebP are accepted, recognized by the first bytes of the file. Every file is checked
    ///     before any is stored, so a refused file leaves nothing behind.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid id, IFormFileCollection files, AppDbContext db, IFileStore store, ITenantContext tenant, TimeProvider clock,
        HttpContext http, CancellationToken ct)
    {
        var area = await db.Set<CommonArea>().AsNoTracking().FirstOrDefaultAsync(a => a.Id == id && a.RemovedAt == null, ct);
        if (area is null) return BuildingErrors.AreaNotFound.ToProblem(http);
        if (files.Count == 0) return BuildingErrors.FileRequired.ToProblem(http);
        var kept = await db.Set<AreaPhoto>().AsNoTracking().Where(p => p.AreaId == id).OrderBy(p => p.AddedAt).ThenBy(p => p.Id).ToListAsync(ct);
        if (kept.Count + files.Count > AreaPhoto.MaxPerArea) return BuildingErrors.TooManyPhotos.ToProblem(http);

        var now = clock.GetUtcNow();
        List<AreaPhoto> photos = [];
        foreach (var file in files)
        {
            await using var content = file.OpenReadStream();
            var header = new byte[FileRules.HeaderLength];
            var read = await content.ReadAtLeastAsync(header, header.Length, throwOnEndOfStream: false, ct);
            var created = AreaPhoto.Create(id, file.FileName, header.AsSpan(0, read), file.Length, now.AddMilliseconds(photos.Count));
            if (!created.IsSuccess) return created.Error!.ToProblem(http);
            photos.Add(created.Value!);
        }

        var condoId = tenant.CondoId!.Value;
        for (var i = 0; i < photos.Count; i++)
        {
            await using var content = files[i].OpenReadStream();
            await store.SaveAsync(FileRules.StorageKey(condoId, photos[i].Id), content, ct);
        }

        db.AddRange(photos);
        await db.SaveChangesAsync(ct);
        return Results.Ok(AreaResponse.From(area, [.. kept, .. photos], clock, await db.CurrentAsync(id, Sindico.Common.Time.CondoCalendar.Today(clock), ct)));
    }
}
