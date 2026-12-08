using Sindico.Building.Domain;
using Sindico.Common.Conversation;
using Sindico.Common.Files;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Infrastructure;

/// <summary>
///     Reads the published notices of the condo of the current request, with their files.
/// </summary>
public sealed class NoticeBoard(AppDbContext db) : INoticeBoard
{
    public Task<IReadOnlyList<NoticeLine>> LatestAsync(int take, CancellationToken ct) =>
        LinesAsync(db.Set<Notice>().Where(n => n.WithdrawnAt == null).OrderByDescending(n => n.PublishedAt).Take(take), ct);

    public Task<IReadOnlyList<NoticeLine>> ByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct) =>
        LinesAsync(db.Set<Notice>().Where(n => n.WithdrawnAt == null && ids.Contains(n.Id)).OrderBy(n => n.PublishedAt), ct);

    private async Task<IReadOnlyList<NoticeLine>> LinesAsync(IQueryable<Notice> query, CancellationToken ct)
    {
        var notices = await query.AsNoTracking().ToListAsync(ct);
        var ids = notices.Select(n => n.Id).ToList();
        var attachments = await db.Set<NoticeAttachment>().AsNoTracking().Where(a => ids.Contains(a.NoticeId)).OrderBy(a => a.Position).ToListAsync(ct);
        return [.. notices.Select(n => new NoticeLine(n.Id, n.Title, n.Body, n.PublishedAt,
            [.. attachments.Where(a => a.NoticeId == n.Id).Select(a => new ChatFile(FileRules.StorageKey(a.CondoId, a.Id), a.FileName, a.ContentType))]))];
    }
}
