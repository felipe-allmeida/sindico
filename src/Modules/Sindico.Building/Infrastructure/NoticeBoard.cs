using Sindico.Building.Domain;
using Sindico.Common.Conversation;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Infrastructure;

/// <summary>
///     Reads the published notices of the condo of the current request, newest first.
/// </summary>
public sealed class NoticeBoard(AppDbContext db) : INoticeBoard
{
    public async Task<IReadOnlyList<NoticeLine>> LatestAsync(int take, CancellationToken ct)
    {
        var notices = await db.Set<Notice>()
            .Where(n => n.WithdrawnAt == null)
            .OrderByDescending(n => n.PublishedAt)
            .Take(take)
            .Select(n => new { n.Title, n.Body, n.PublishedAt })
            .ToListAsync(ct);
        return [.. notices.Select(n => new NoticeLine(n.Title, n.Body, n.PublishedAt))];
    }
}
