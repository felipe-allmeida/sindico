using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Files;
using Sindico.Common.Security;
using Sindico.Common.Tenancy;
using Sindico.Persistence;
using Sindico.Service.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Service.Endpoints.Brand;

public sealed class UploadLogo : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/service/brand/logo", Handle).RequirePermission(Permissions.ContractWrite).DisableAntiforgery().WithTags("Service");

    /// <summary>
    ///     Stores the logo of who provides the management service, sent as a form with the file, in the place of the
    ///     one before.
    /// </summary>
    /// <remarks>
    ///     Only the manager changes it. The session comes in the <c>Authorization</c> header and never in a cookie, so
    ///     there is no forgery token to check. Only JPEG, PNG and WebP are accepted, recognized by the first bytes of
    ///     the file.
    /// </remarks>
    private static async Task<IResult> Handle(
        IFormFile? file, AppDbContext db, IFileStore store, ITenantContext tenant, TimeProvider clock, ClaimsPrincipal session, HttpContext http,
        CancellationToken ct)
    {
        if (file is null) return ServiceErrors.LogoRequired.ToProblem(http);
        var now = clock.GetUtcNow();
        var brand = await db.Set<ServiceBrand>().FirstOrDefaultAsync(ct);
        if (brand is null) db.Add(brand = ServiceBrand.Create(session.UserId(), now));

        await using var content = file.OpenReadStream();
        var header = new byte[FileRules.HeaderLength];
        var read = await content.ReadAtLeastAsync(header, header.Length, throwOnEndOfStream: false, ct);
        var changed = brand.ChangeLogo(file.FileName, header.AsSpan(0, read), file.Length, session.UserId(), now);
        if (!changed.IsSuccess) return changed.Error!.ToProblem(http);

        content.Position = 0;
        await store.SaveAsync(FileRules.StorageKey(tenant.CondoId!.Value, changed.Value), content, ct);
        await db.SaveChangesAsync(ct);
        return Results.Ok(BrandResponse.From(brand));
    }
}
