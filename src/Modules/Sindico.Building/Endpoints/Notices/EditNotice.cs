using Sindico.Building.Domain;
using Sindico.Common.Conversation;
using Sindico.Common.Endpoints;
using Sindico.Common.Files;
using Sindico.Common.Jobs;
using Sindico.Common.Security;
using Sindico.Common.Tenancy;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Notices;

public sealed class EditNotice : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/building/notices/{id:guid}", Handle).RequirePermission(Permissions.BuildingWrite).DisableAntiforgery().WithTags("Building");

    /// <summary>
    ///     Changes a notice that has not gone out yet: the title, the text, the time and the files, sent as a form.
    /// </summary>
    /// <remarks>
    ///     <para>
    ///         <c>keep</c> names the files the notice already has and keeps, and the others are taken out. Without
    ///         <c>day</c> and <c>time</c> the notice goes out now.
    ///     </para>
    ///     <para>
    ///         A notice that already went out is refused, also when the sending starts while this call is being
    ///         answered.
    ///     </para>
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid id, [FromForm] string? title, [FromForm] string? body, [FromForm] string? day, [FromForm] string? time,
        [FromForm] Guid[]? keep, IFormFileCollection files, AppDbContext db, IFileStore store, ITenantContext tenant,
        IJobQueue jobs, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var notice = await db.Set<Notice>().FirstOrDefaultAsync(n => n.Id == id, ct);
        if (notice is null) return BuildingErrors.NoticeNotFound.ToProblem(http);
        var sendAt = NoticeFiles.SendAt(day, time);
        if (!sendAt.IsSuccess) return sendAt.Error!.ToProblem(http);
        var before = notice.ScheduledFor;
        if (notice.Edit(title, body, sendAt.Value, clock.GetUtcNow()) is { } error) return error.ToProblem(http);

        var current = await db.Set<NoticeAttachment>().Where(a => a.NoticeId == id).OrderBy(a => a.Position).ToListAsync(ct);
        var kept = current.Where(a => keep is not null && keep.Contains(a.Id)).ToList();
        var removed = current.Except(kept).ToList();
        var added = await NoticeFiles.CheckAsync(id, files, kept.Count, ct);
        if (!added.IsSuccess) return added.Error!.ToProblem(http);
        var condoId = tenant.CondoId!.Value;
        await NoticeFiles.StoreAsync(store, condoId, files, added.Value!, ct);

        for (var i = 0; i < kept.Count; i++) kept[i].MoveTo(i);
        db.RemoveRange(removed);
        db.AddRange(added.Value!);
        // The job of the earlier time carries that time and sends nothing: only a new time needs a new job.
        if (notice.ScheduledFor != before)
            jobs.Enqueue(new NoticeAnnouncement(notice.Id, notice.ScheduledFor), notBefore: notice.SentAt is null ? notice.ScheduledFor : null);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            foreach (var attachment in added.Value!) await store.DeleteAsync(FileRules.StorageKey(condoId, attachment.Id), ct);
            return BuildingErrors.NoticeAlreadySent.ToProblem(http);
        }

        foreach (var attachment in removed) await store.DeleteAsync(FileRules.StorageKey(condoId, attachment.Id), ct);
        return Results.Ok(NoticeResponse.From(notice, [.. kept, .. added.Value!]));
    }
}
