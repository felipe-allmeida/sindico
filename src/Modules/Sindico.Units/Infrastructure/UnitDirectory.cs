using System.Globalization;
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

    public async Task<IReadOnlyCollection<Guid>> PeopleOfUnitsLabelledAsync(string text, CancellationToken ct)
    {
        var units = await db.Set<Unit>().AsNoTracking().Select(u => new { u.Id, u.Part, u.Block, u.Number }).ToListAsync(ct);
        var found = units.Where(u => Holds(Label(u.Part, u.Block, u.Number), text)).Select(u => u.Id).ToList();
        if (found.Count == 0) return [];
        return await db.Set<Occupancy>().AsNoTracking().Where(o => found.Contains(o.UnitId)).Select(o => o.UserId).Distinct().ToListAsync(ct);
    }

    /// <summary>
    ///     Returns how a unit is called: the part, the block and the number that it has, with a space between them.
    /// </summary>
    public static string Label(string part, string block, string number) =>
        string.Join(' ', new[] { part, block, number }.Where(label => label.Length > 0));

    private static bool Holds(string label, string text) =>
        CultureInfo.InvariantCulture.CompareInfo.IndexOf(label, text.Trim(), CompareOptions.IgnoreCase | CompareOptions.IgnoreNonSpace) >= 0;
}
