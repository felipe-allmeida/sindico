using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Units.Domain;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Units.Infrastructure;

public sealed class UnitDirectory(AppDbContext db) : IUnitDirectory
{
    public Task<bool> ExistsAsync(Guid unitId, CancellationToken ct) => db.Set<Unit>().AnyAsync(u => u.Id == unitId, ct);

    public async Task<IReadOnlyList<UnitPeople>> AllAsync(CancellationToken ct)
    {
        var units = await db.Set<Unit>().AsNoTracking().OrderBy(u => u.CreatedAt).ThenBy(u => u.Id).Select(u => new { u.Id, u.Part }).ToListAsync(ct);
        var people = (await db.Set<Occupancy>().AsNoTracking().OrderBy(o => o.CreatedAt).ThenBy(o => o.Id)
            .Select(o => new { o.UnitId, o.UserId, o.Kind }).ToListAsync(ct)).ToLookup(o => o.UnitId);
        return [.. units.Select(u => new UnitPeople(u.Id, u.Part,
            [.. people[u.Id].Select(o => new UnitPerson(o.UserId, o.Kind == ResidentKind.Owner, o.Kind == ResidentKind.Operator))]))];
    }
}
