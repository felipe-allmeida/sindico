using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Areas;

public sealed class RemoveAreaPhoto : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapDelete("/building/areas/{id:guid}/photos/{photoId:guid}", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Removes a photo of a common area, which stops being shown and sent to residents.
    /// </summary>
    private static async Task<IResult> Handle(Guid id, Guid photoId, AppDbContext db, HttpContext http, CancellationToken ct)
    {
        var photo = await db.Set<AreaPhoto>().FirstOrDefaultAsync(p => p.Id == photoId && p.AreaId == id, ct);
        if (photo is null) return BuildingErrors.AttachmentNotFound.ToProblem(http);

        db.Remove(photo);
        await db.SaveChangesAsync(ct);
        return Results.NoContent();
    }
}
