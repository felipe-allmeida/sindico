using Sindico.Common.Files;
using Sindico.Finance.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Finance.Infrastructure;

/// <summary>
///     Tells which stored files are receipts and quotes.
/// </summary>
public sealed class FinanceFiles(AppDbContext db) : IFileOwner
{
    public async Task<IReadOnlyCollection<Guid>> KeepsAsync(IReadOnlyCollection<Guid> fileIds, CancellationToken ct) =>
        await db.Set<StoredFile>().AsNoTracking().Where(f => fileIds.Contains(f.Id)).Select(f => f.Id).ToListAsync(ct);
}
