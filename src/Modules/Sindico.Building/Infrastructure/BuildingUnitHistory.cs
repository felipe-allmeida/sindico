using Sindico.Building.Domain;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Infrastructure;

/// <summary>
///     Answers whether a unit voted in a poll, or a person linked to it booked a common area.
/// </summary>
/// <remarks>
///     A booking belongs to the person it is for, so the people of the unit stand for it. A vote counted by unit
///     names the unit itself.
/// </remarks>
public sealed class BuildingUnitHistory(AppDbContext db) : IUnitHistory
{
    public async Task<bool> HasAnyAsync(UnitRecord unit, CancellationToken ct) =>
        await db.Set<PollVote>().AnyAsync(v => v.VoterId == unit.UnitId, ct)
        || (unit.People.Count > 0 && await db.Set<Reservation>().AnyAsync(r => unit.People.Contains(r.UserId), ct));
}
