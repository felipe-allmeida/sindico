using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Units.Domain;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Units.Infrastructure;

public sealed class PartDirectory(AppDbContext db) : IPartDirectory
{
    public async Task<IReadOnlyList<string>> AllAsync(CancellationToken ct) =>
        await db.Set<Unit>().Where(u => u.Part != "").Select(u => u.Part).Distinct().OrderBy(p => p).ToListAsync(ct);

    public async Task<IReadOnlyList<string>> OfUserAsync(Guid userId, CancellationToken ct) =>
        await (
            from o in db.Set<Occupancy>()
            join u in db.Set<Unit>() on o.UnitId equals u.Id
            where o.UserId == userId && u.Part != ""
            select u.Part).Distinct().OrderBy(p => p).ToListAsync(ct);
}
