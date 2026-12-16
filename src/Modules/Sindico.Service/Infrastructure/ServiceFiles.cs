using Sindico.Common.Files;
using Sindico.Persistence;
using Sindico.Service.Domain;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Service.Infrastructure;

/// <summary>
///     Tells which stored files are photos of visits.
/// </summary>
public sealed class ServiceFiles(AppDbContext db) : IFileOwner
{
    public async Task<IReadOnlyCollection<Guid>> KeepsAsync(IReadOnlyCollection<Guid> fileIds, CancellationToken ct) =>
        await db.Set<VisitPhoto>().AsNoTracking().Where(p => fileIds.Contains(p.Id)).Select(p => p.Id).ToListAsync(ct);
}
