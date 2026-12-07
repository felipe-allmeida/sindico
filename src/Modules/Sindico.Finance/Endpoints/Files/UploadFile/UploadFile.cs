using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Files;
using Sindico.Common.Security;
using Sindico.Common.Tenancy;
using Sindico.Finance.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Finance.Endpoints.Files.UploadFile;

public sealed record UploadFileResponse(Guid Id, string Name, string ContentType, long Size);

public sealed class UploadFile : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/finance/files", Handle).RequirePermission(Permissions.FinanceWrite).DisableAntiforgery().WithTags("Finance");

    /// <summary>
    ///     Stores a receipt or a quote document, to be linked to an entry or to a quote afterwards.
    /// </summary>
    /// <remarks>
    ///     The session comes in the <c>Authorization</c> header and never in a cookie, so there is no forgery token
    ///     to check. Only PDF, JPEG, PNG and WebP are accepted, recognized by the first bytes of the file.
    /// </remarks>
    private static async Task<IResult> Handle(
        IFormFile? file, AppDbContext db, IFileStore store, ITenantContext tenant, TimeProvider clock,
        ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        if (file is null || file.Length == 0) return FinanceErrors.FileRequired.ToProblem(http);
        if (file.Length > StoredFile.MaxSize) return FinanceErrors.FileTooLarge.ToProblem(http);

        await using var content = file.OpenReadStream();
        var header = new byte[StoredFile.HeaderLength];
        var read = await content.ReadAtLeastAsync(header, header.Length, throwOnEndOfStream: false, ct);
        var created = StoredFile.Create(file.FileName, header.AsSpan(0, read), file.Length, session.UserId(), clock.GetUtcNow());
        if (!created.IsSuccess) return created.Error!.ToProblem(http);
        var stored = created.Value!;

        content.Position = 0;
        await store.SaveAsync(StoredFile.StorageKey(tenant.CondoId!.Value, stored.Id), content, ct);
        db.Add(stored);
        await db.SaveChangesAsync(ct);
        return Results.Created($"/finance/files/{stored.Id}", new UploadFileResponse(stored.Id, stored.Name, stored.ContentType, stored.Size));
    }
}
