using Sindico.Common.Files;
using Sindico.Conversation.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Conversation.Infrastructure;

/// <summary>
///     Gives the files people sent on WhatsApp that joined no request, and tells which stored files are still drafts.
/// </summary>
/// <remarks>
///     A draft is abandoned once it waited past <see cref="DraftFile.AbandonedBefore" />: the daily check of the file
///     store deletes its bytes and then its row.
/// </remarks>
public sealed class DraftFiles(AppDbContext db, TimeProvider clock) : IExpiringFiles, IFileOwner
{
    public async Task<IReadOnlyList<Guid>> ExpiredAsync(CancellationToken ct)
    {
        var before = DraftFile.AbandonedBefore(clock.GetUtcNow());
        return await db.Set<DraftFile>().AsNoTracking().Where(d => d.At < before).Select(d => d.Id).ToListAsync(ct);
    }

    public async Task ForgetAsync(IReadOnlyCollection<Guid> fileIds, CancellationToken ct)
    {
        if (fileIds.Count == 0) return;
        db.RemoveRange(await db.Set<DraftFile>().Where(d => fileIds.Contains(d.Id)).ToListAsync(ct));
        await db.SaveChangesAsync(ct);
    }

    public async Task<IReadOnlyCollection<Guid>> KeepsAsync(IReadOnlyCollection<Guid> fileIds, CancellationToken ct) =>
        await db.Set<DraftFile>().AsNoTracking().Where(d => fileIds.Contains(d.Id)).Select(d => d.Id).ToListAsync(ct);
}
