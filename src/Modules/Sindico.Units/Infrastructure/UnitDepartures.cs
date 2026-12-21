using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Units.Domain;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Units.Infrastructure;

/// <summary>
///     Takes a person who leaves the condo out of every unit they were linked to.
/// </summary>
/// <remarks>
///     The links are removed without saving: the identity module saves them with the departure, and the change log
///     keeps each one.
/// </remarks>
public sealed class UnitDepartures(AppDbContext db) : IMembershipObserver
{
    public async Task LeavingAsync(Guid userId, CancellationToken ct) =>
        db.RemoveRange(await db.Set<Occupancy>().Where(o => o.UserId == userId).ToListAsync(ct));
}
