using Sindico.Common.Endpoints;
using Sindico.Common.Files;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Service.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Service.Endpoints.Brand;

public sealed class DownloadLogo : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/service/brand/logo/{id:guid}", Handle).RequirePermission(Permissions.ServiceRead).WithTags("Service");

    /// <summary>
    ///     Returns the logo of who provides the management service.
    /// </summary>
    /// <remarks>
    ///     Only the logo in use is returned: one that was replaced or taken out is not found. The content type is the
    ///     one found when the logo was stored, and the browser is told not to guess another.
    /// </remarks>
    private static async Task<IResult> Handle(Guid id, AppDbContext db, IFileStore store, HttpContext http, CancellationToken ct)
    {
        var brand = await db.Set<ServiceBrand>().AsNoTracking().FirstOrDefaultAsync(b => b.LogoId == id, ct);
        var content = brand is null ? null : store.OpenRead(FileRules.StorageKey(brand.CondoId, id));
        if (brand is null || content is null) return ServiceErrors.LogoNotFound.ToProblem(http);

        http.Response.Headers.XContentTypeOptions = "nosniff";
        http.Response.Headers.CacheControl = "private, no-store";
        return Results.File(content, brand.LogoContentType, brand.LogoFileName);
    }
}
