using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Units.Domain;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Units.Infrastructure;

public sealed class PartDirectory(AppDbContext db) : IPartDirectory
{
    public async Task<IReadOnlyList<string>> AllAsync(CancellationToken ct) =>
        await db.Set<Part>().OrderBy(p => p.Position).ThenBy(p => p.Name).Select(p => p.Name).ToListAsync(ct);

    public async Task<IReadOnlyList<string>> OfUserAsync(Guid userId, CancellationToken ct) =>
        await (
            from o in db.Set<Occupancy>()
            join u in db.Set<Unit>() on o.UnitId equals u.Id
            where o.UserId == userId && u.Part != ""
            select u.Part).Distinct().OrderBy(p => p).ToListAsync(ct);

    /// <summary>
    ///     Returns whether a unit can be in the part: one of the registered parts, or none in a building that is a
    ///     single condo.
    /// </summary>
    /// <param name="part">The normalized name of the part, or an empty text for none.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    public async Task<bool> AcceptsAsync(string part, CancellationToken ct)
    {
        var parts = await AllAsync(ct);
        return parts.Count == 0 ? part.Length == 0 : parts.Contains(part);
    }
}
