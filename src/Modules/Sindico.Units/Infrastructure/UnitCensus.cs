using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Units.Domain;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Units.Infrastructure;

/// <summary>
///     Counts units across condos; used only by the administrator list, whose session belongs to no condo.
/// </summary>
public sealed class UnitCensus(AppDbContext db) : IUnitCensus
{
    public async Task<IReadOnlyDictionary<Guid, int>> PerCondoAsync(CancellationToken ct) =>
        await db.Set<Unit>().IgnoreQueryFilters()
            .GroupBy(u => u.CondoId)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count, ct);
}
