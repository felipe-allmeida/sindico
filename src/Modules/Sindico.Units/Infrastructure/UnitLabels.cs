using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Units.Domain;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Units.Infrastructure;

public sealed class UnitLabels(AppDbContext db) : IUnitLabels
{
    public async Task<IReadOnlyDictionary<Guid, IReadOnlyList<UnitName>>> OfPeopleAsync(IReadOnlyCollection<Guid> userIds, CancellationToken ct)
    {
        if (userIds.Count == 0) return new Dictionary<Guid, IReadOnlyList<UnitName>>();
        var rows = await db.Set<Occupancy>().AsNoTracking().Where(o => userIds.Contains(o.UserId))
            .Join(db.Set<Unit>(), o => o.UnitId, u => u.Id, (o, u) => new { o.UserId, u.Part, u.Block, u.Number, u.CreatedAt, u.Id })
            .OrderBy(r => r.CreatedAt).ThenBy(r => r.Id)
            .ToListAsync(ct);
        return rows.GroupBy(r => r.UserId)
            .ToDictionary(g => g.Key, g => (IReadOnlyList<UnitName>)[.. g.Select(r => new UnitName(r.Part, r.Block, r.Number)).Distinct()]);
    }
}
