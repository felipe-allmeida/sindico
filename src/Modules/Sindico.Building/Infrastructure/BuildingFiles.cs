using Sindico.Building.Domain;
using Sindico.Common.Files;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Infrastructure;

/// <summary>
///     Tells which stored files are files of notices, documents or photos of common areas.
/// </summary>
public sealed class BuildingFiles(AppDbContext db) : IFileOwner
{
    public async Task<IReadOnlyCollection<Guid>> KeepsAsync(IReadOnlyCollection<Guid> fileIds, CancellationToken ct) =>
    [
        .. await db.Set<NoticeAttachment>().AsNoTracking().Where(a => fileIds.Contains(a.Id)).Select(a => a.Id).ToListAsync(ct),
        .. await db.Set<Document>().AsNoTracking().Where(d => fileIds.Contains(d.Id)).Select(d => d.Id).ToListAsync(ct),
        .. await db.Set<AreaPhoto>().AsNoTracking().Where(p => fileIds.Contains(p.Id)).Select(p => p.Id).ToListAsync(ct),
    ];
}
