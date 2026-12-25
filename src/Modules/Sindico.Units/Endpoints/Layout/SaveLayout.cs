using Sindico.Common.Endpoints;
using Sindico.Common.Results;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Units.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Units.Endpoints.Layout;

public sealed record SaveLayoutRequest(string? BlockWord, IReadOnlyList<PartEntry>? Parts);

public sealed class SaveLayout : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/units/layout", Handle).RequirePermission(Permissions.UnitsWrite).WithTags("Units");

    /// <summary>
    ///     Saves the condos that share the building and how it calls its towers.
    /// </summary>
    /// <remarks>
    ///     <para>The list is saved whole: a part with an identifier is kept or renamed, one without is new, and the
    ///     ones left out are removed. See <see cref="PartList.Plan" /> for what is refused.</para>
    ///     <para>A new name reaches the units of the part and whatever other modules keep under it
    ///     (<see cref="IPartObserver" />), in one transaction. The change log records the part; the units and the
    ///     entries follow it without a line each.</para>
    /// </remarks>
    private static async Task<IResult> Handle(
        SaveLayoutRequest request, AppDbContext db, IEnumerable<IPartObserver> observers, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        if (!EnumName.TryParse<BlockWord>(request.BlockWord, out var word)) return UnitErrors.InvalidBlockWord.ToProblem(http);

        var existing = await db.Set<Part>().OrderBy(p => p.Position).ToListAsync(ct);
        var plan = PartList.Plan(existing, request.Parts ?? [], await GetLayout.CountsAsync(db, ct));
        if (!plan.IsSuccess) return plan.Error!.ToProblem(http);
        var changes = plan.Value!;

        foreach (var part in changes.Removed.Where(p => p != changes.Released))
            foreach (var observer in observers)
                if (await observer.IsUsedAsync(part.Name, ct)) return UnitErrors.PartHasEntries.ToProblem(http);

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var renamed = changes.Kept.Where(k => k.Part.Name != k.Name).Select(k => (From: k.Part.Name, To: k.Name)).ToList();
        // A name that another part still has is reached in two steps, so that "A becomes B and B becomes A" never
        // merges the two, in the units or under the unique name of the parts.
        var crossing = renamed.Any(r => existing.Any(p => p.Name == r.To));
        if (changes.Released is { } released) renamed.Add((released.Name, ""));
        if (crossing)
        {
            for (var i = 0; i < renamed.Count; i++) await MoveAsync(renamed[i].From, Step(i));
            for (var i = 0; i < renamed.Count; i++) await MoveAsync(Step(i), renamed[i].To);
        }
        else
        {
            foreach (var (from, to) in renamed) await MoveAsync(from, to);
        }
        if (changes.Adopts is { } adopts) await db.Set<Unit>().Where(u => u.Part == "").ExecuteUpdateAsync(s => s.SetProperty(u => u.Part, adopts), ct);

        db.RemoveRange(changes.Removed);
        if (crossing)
        {
            foreach (var (part, _, position) in changes.Kept) part.Rename(Step(position));
            await db.SaveChangesAsync(ct);
        }
        foreach (var (part, name, position) in changes.Kept)
        {
            part.Rename(name);
            part.MoveTo(position);
        }
        var now = clock.GetUtcNow();
        db.AddRange(changes.Added.Select(a => new Part(a.Name, a.Position, now)));

        var layout = await db.Set<BuildingLayout>().FirstOrDefaultAsync(ct);
        if (layout is null) db.Add(new BuildingLayout(word));
        else layout.Call(word);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException e) when (e.IsUniqueViolation())
        {
            return UnitErrors.PartRepeated.ToProblem(http);
        }
        await transaction.CommitAsync(ct);
        return Results.Ok(await GetLayout.ReadAsync(db, ct));

        static string Step(int index) => $"\u0001{index}";

        async Task MoveAsync(string from, string to)
        {
            await db.Set<Unit>().Where(u => u.Part == from).ExecuteUpdateAsync(s => s.SetProperty(u => u.Part, to), ct);
            foreach (var observer in observers) await observer.RenamedAsync(from, to, ct);
        }
    }
}
