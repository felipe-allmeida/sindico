using Sindico.Building.Domain;
using Sindico.Common.Conversation;
using Sindico.Common.Files;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Infrastructure;

/// <summary>
///     Reads the notices of the condo of the current request that went out, with their files.
/// </summary>
public sealed class NoticeBoard(AppDbContext db, TimeProvider clock) : INoticeBoard
{
    public Task<IReadOnlyList<NoticeLine>> LatestAsync(int take, CancellationToken ct) =>
        LinesAsync(db.Set<Notice>().Where(n => n.WithdrawnAt == null && n.SentAt != null).OrderByDescending(n => n.PublishedAt).Take(take), ct);

    public Task<IReadOnlyList<NoticeLine>> ByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct) =>
        LinesAsync(db.Set<Notice>().Where(n => n.WithdrawnAt == null && n.SentAt != null && ids.Contains(n.Id)).OrderBy(n => n.PublishedAt), ct);

    public async Task<NoticeLine?> TakeAsync(Guid noticeId, DateTimeOffset? scheduledFor, CancellationToken ct)
    {
        var notice = await db.Set<Notice>().FirstOrDefaultAsync(n => n.Id == noticeId, ct);
        if (notice is null || !notice.StartSending(scheduledFor, clock.GetUtcNow())) return null;
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            // The team changed or cancelled the notice at this very moment: this job sends nothing.
            db.Entry(notice).State = EntityState.Detached;
            return null;
        }

        return (await ByIdsAsync([noticeId], ct)).FirstOrDefault();
    }

    private async Task<IReadOnlyList<NoticeLine>> LinesAsync(IQueryable<Notice> query, CancellationToken ct)
    {
        var notices = await query.AsNoTracking().ToListAsync(ct);
        var ids = notices.Select(n => n.Id).ToList();
        var attachments = await db.Set<NoticeAttachment>().AsNoTracking().Where(a => ids.Contains(a.NoticeId)).OrderBy(a => a.Position).ToListAsync(ct);
        return [.. notices.Select(n => new NoticeLine(n.Id, n.Title, n.Body, n.PublishedAt,
            [.. attachments.Where(a => a.NoticeId == n.Id).Select(a => new ChatFile(FileRules.StorageKey(a.CondoId, a.Id), a.FileName, a.ContentType))]))];
    }
}
