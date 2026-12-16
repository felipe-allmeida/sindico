using System.Security.Claims;
using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Jobs;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Sindico.Common.Files;
using Sindico.Common.Tenancy;
using Microsoft.AspNetCore.Mvc;

namespace Sindico.Building.Endpoints.Documents;

public sealed class UploadDocument : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/building/documents", Handle).RequirePermission(Permissions.BuildingWrite).DisableAntiforgery()
            .WithMetadata(new RequestSizeLimitAttribute(Document.MaxSize + 1024 * 1024)).WithTags("Building");

    /// <summary>
    ///     Stores a document of the building, sent as a form with the file, the title and the category.
    /// </summary>
    /// <remarks>
    ///     The session comes in the <c>Authorization</c> header and never in a cookie, so there is no forgery token
    ///     to check. Only PDF, JPEG, PNG and WebP are accepted, recognized by the first bytes of the file. A document
    ///     marked to answer questions goes to the line that reads its text, without holding this call.
    /// </remarks>
    private static async Task<IResult> Handle(
        [FromForm] string? title, [FromForm] string? category, [FromForm] bool? useInAnswers, IFormFile? file,
        AppDbContext db, IFileStore store, ITenantContext tenant, IJobQueue jobs, TimeProvider clock, ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        if (file is null) return BuildingErrors.FileRequired.ToProblem(http);

        await using var content = file.OpenReadStream();
        var header = new byte[FileRules.HeaderLength];
        var read = await content.ReadAtLeastAsync(header, header.Length, throwOnEndOfStream: false, ct);
        var created = Document.Create(title, category, file.FileName, header.AsSpan(0, read), file.Length, session.UserId(), clock.GetUtcNow(), useInAnswers == true);
        if (!created.IsSuccess) return created.Error!.ToProblem(http);
        var document = created.Value!;

        content.Position = 0;
        await store.SaveAsync(FileRules.StorageKey(tenant.CondoId!.Value, document.Id), content, ct);
        db.Add(document);
        if (document.Reading == DocumentReading.Waiting) jobs.Enqueue(new Sindico.Common.Knowledge.DocumentToRead(document.Id));
        await db.SaveChangesAsync(ct);
        return Results.Created($"/building/documents/{document.Id}", DocumentResponse.From(document));
    }
}
