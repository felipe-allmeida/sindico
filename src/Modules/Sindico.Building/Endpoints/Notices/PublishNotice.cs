using System.Security.Claims;
using Sindico.Building.Domain;
using Sindico.Common.Conversation;
using Sindico.Common.Endpoints;
using Sindico.Common.Jobs;
using Sindico.Common.Files;
using Sindico.Common.Security;
using Sindico.Common.Tenancy;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Building.Endpoints.Notices;

public sealed class PublishNotice : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/building/notices", Handle).RequirePermission(Permissions.BuildingWrite).DisableAntiforgery().WithTags("Building");

    /// <summary>
    ///     Publishes a notice to every person of the condo, sent as a form with the title, the text and up to five files.
    /// </summary>
    /// <remarks>
    ///     <para>
    ///         The session comes in the <c>Authorization</c> header and never in a cookie, so there is no forgery
    ///         token to check. Only PDF, JPEG, PNG and WebP are accepted, recognized by the first bytes of the file.
    ///     </para>
    ///     <para>
    ///         The sending outside the site is queued in the same save as the notice and happens after it, without
    ///         holding this call.
    ///     </para>
    /// </remarks>
    private static async Task<IResult> Handle(
        [FromForm] string? title, [FromForm] string? body, IFormFileCollection files, AppDbContext db, IFileStore store,
        ITenantContext tenant, IJobQueue jobs, TimeProvider clock, ClaimsPrincipal session, HttpContext http,
        CancellationToken ct)
    {
        var published = Notice.Publish(title, body, session.UserId(), clock.GetUtcNow());
        if (!published.IsSuccess) return published.Error!.ToProblem(http);
        var notice = published.Value!;
        if (files.Count > Notice.MaxAttachments) return BuildingErrors.TooManyFiles.ToProblem(http);

        // Every file is checked before any is stored, so a refused file leaves nothing behind.
        List<NoticeAttachment> attachments = [];
        foreach (var file in files)
        {
            await using var content = file.OpenReadStream();
            var header = new byte[FileRules.HeaderLength];
            var read = await content.ReadAtLeastAsync(header, header.Length, throwOnEndOfStream: false, ct);
            var created = NoticeAttachment.Create(notice.Id, attachments.Count, file.FileName, header.AsSpan(0, read), file.Length);
            if (!created.IsSuccess) return created.Error!.ToProblem(http);
            attachments.Add(created.Value!);
        }

        var condoId = tenant.CondoId!.Value;
        for (var i = 0; i < attachments.Count; i++)
        {
            await using var content = files[i].OpenReadStream();
            await store.SaveAsync(FileRules.StorageKey(condoId, attachments[i].Id), content, ct);
        }

        db.Add(notice);
        db.AddRange(attachments);
        jobs.Enqueue(new NoticeAnnouncement(notice.Id));
        await db.SaveChangesAsync(ct);
        return Results.Created($"/building/notices/{notice.Id}", NoticeResponse.From(notice, attachments));
    }
}
