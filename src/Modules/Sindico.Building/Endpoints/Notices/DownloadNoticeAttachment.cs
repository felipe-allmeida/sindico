using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Files;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Notices;

public sealed class DownloadNoticeAttachment : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/building/notices/{id:guid}/attachments/{attachmentId:guid}/file", Handle)
            .RequirePermission(Permissions.BuildingRead).WithTags("Building");

    /// <summary>
    ///     Returns a file of a notice that was not withdrawn.
    /// </summary>
    /// <remarks>
    ///     <para>
    ///         The files of a notice that has not gone out yet are returned only to who can publish notices.
    ///     </para>
    ///     <para>
    ///         The content type is the one found when the file was stored, and the browser is told not to guess another.
    ///     </para>
    /// </remarks>
    private static async Task<IResult> Handle(Guid id, Guid attachmentId, AppDbContext db, IFileStore store, System.Security.Claims.ClaimsPrincipal session, HttpContext http,
        CancellationToken ct)
    {
        var team = session.Can(Permissions.BuildingWrite);
        var visible = await db.Set<Notice>().AnyAsync(n => n.Id == id && n.WithdrawnAt == null && (team || n.SentAt != null), ct);
        var attachment = visible
            ? await db.Set<NoticeAttachment>().AsNoTracking().FirstOrDefaultAsync(a => a.Id == attachmentId && a.NoticeId == id, ct)
            : null;
        var content = attachment is null ? null : store.OpenRead(FileRules.StorageKey(attachment.CondoId, attachment.Id));
        if (attachment is null || content is null) return BuildingErrors.AttachmentNotFound.ToProblem(http);

        http.Response.Headers.XContentTypeOptions = "nosniff";
        http.Response.Headers.CacheControl = "private, no-store";
        return Results.File(content, attachment.ContentType, attachment.FileName);
    }
}
