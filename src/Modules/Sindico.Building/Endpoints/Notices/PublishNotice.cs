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
    ///     <para>
    ///         With <c>day</c> (<c>yyyy-MM-dd</c>) and <c>time</c> (<c>HH:mm</c>), in the time of the condo, the notice
    ///         waits for that time, up to one year ahead: until then only the team sees it.
    ///     </para>
    /// </remarks>
    private static async Task<IResult> Handle(
        [FromForm] string? title, [FromForm] string? body, [FromForm] string? day, [FromForm] string? time,
        IFormFileCollection files, AppDbContext db, IFileStore store, ITenantContext tenant, IJobQueue jobs, TimeProvider clock,
        ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        var sendAt = NoticeFiles.SendAt(day, time);
        if (!sendAt.IsSuccess) return sendAt.Error!.ToProblem(http);
        var published = Notice.Publish(title, body, session.UserId(), clock.GetUtcNow(), sendAt.Value);
        if (!published.IsSuccess) return published.Error!.ToProblem(http);
        var notice = published.Value!;
        var attachments = await NoticeFiles.CheckAsync(notice.Id, files, kept: 0, ct);
        if (!attachments.IsSuccess) return attachments.Error!.ToProblem(http);
        await NoticeFiles.StoreAsync(store, tenant.CondoId!.Value, files, attachments.Value!, ct);

        db.Add(notice);
        db.AddRange(attachments.Value!);
        jobs.Enqueue(new NoticeAnnouncement(notice.Id, notice.ScheduledFor), notBefore: notice.ScheduledFor);
        await db.SaveChangesAsync(ct);
        return Results.Created($"/building/notices/{notice.Id}", NoticeResponse.From(notice, attachments.Value!));
    }
}
