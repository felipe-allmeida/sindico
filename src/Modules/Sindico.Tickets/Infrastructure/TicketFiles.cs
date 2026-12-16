using Sindico.Common.Files;
using Sindico.Persistence;
using Sindico.Tickets.Domain;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Tickets.Infrastructure;

/// <summary>
///     Tells which stored files are files of requests.
/// </summary>
public sealed class TicketFiles(AppDbContext db) : IFileOwner
{
    public async Task<IReadOnlyCollection<Guid>> KeepsAsync(IReadOnlyCollection<Guid> fileIds, CancellationToken ct) =>
        await db.Set<TicketAttachment>().AsNoTracking().Where(a => fileIds.Contains(a.Id)).Select(a => a.Id).ToListAsync(ct);
}
