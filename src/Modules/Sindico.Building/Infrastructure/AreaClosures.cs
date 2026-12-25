using Sindico.Building.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Infrastructure;

/// <summary>
///     Reads the closures of the common areas that still count: the ones going on and the ones still to come.
/// </summary>
internal static class AreaClosures
{
    /// <summary>
    ///     Returns the closure of an area that is going on or, when there is none, the next one to start.
    /// </summary>
    /// <param name="tracked">Whether the closure is going to be changed in this unit of work.</param>
    public static async Task<AreaClosure?> CurrentAsync(this AppDbContext db, Guid areaId, DateOnly today, CancellationToken ct, bool tracked = false)
    {
        var closures = db.Set<AreaClosure>().Where(c => c.AreaId == areaId && c.LastDay >= today).OrderBy(c => c.FirstDay).ThenBy(c => c.Id);
        return await (tracked ? closures : closures.AsNoTracking()).FirstOrDefaultAsync(ct);
    }

    /// <summary>
    ///     Returns, for each area that has one, its closure that is going on or the next one to start.
    /// </summary>
    public static async Task<Dictionary<Guid, AreaClosure>> CurrentByAreaAsync(this AppDbContext db, DateOnly today, CancellationToken ct) =>
        (await db.Set<AreaClosure>().AsNoTracking().Where(c => c.LastDay >= today).OrderBy(c => c.FirstDay).ThenBy(c => c.Id).ToListAsync(ct))
            .GroupBy(c => c.AreaId).ToDictionary(g => g.Key, g => g.First());

    /// <summary>
    ///     Returns whether an area is closed for a while on a date.
    /// </summary>
    public static Task<bool> ClosedOnAsync(this AppDbContext db, Guid areaId, DateOnly date, CancellationToken ct) =>
        db.Set<AreaClosure>().AnyAsync(c => c.AreaId == areaId && c.FirstDay <= date && c.LastDay >= date, ct);
}
