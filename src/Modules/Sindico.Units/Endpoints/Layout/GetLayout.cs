using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Units.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Units.Endpoints.Layout;

/// <summary>
///     Represents one of the condos that share the building.
/// </summary>
/// <param name="Units">How many units it has.</param>
public sealed record PartResponse(Guid Id, string Name, int Units);

/// <summary>
///     Represents how the building is laid out.
/// </summary>
/// <param name="BlockWord">How the building calls its constructions: <c>Block</c> or <c>Tower</c>.</param>
/// <param name="Parts">The condos that share the building, in the order the team gave them; empty for a single condo.</param>
/// <param name="Units">How many units the building has.</param>
public sealed record LayoutResponse(string BlockWord, IReadOnlyList<PartResponse> Parts, int Units);

public sealed class GetLayout : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/units/layout", Handle).RequirePermission(Permissions.UnitsRead).WithTags("Units");

    /// <summary>
    ///     Returns the condos that share the building and how it calls its towers.
    /// </summary>
    private static async Task<IResult> Handle(AppDbContext db, CancellationToken ct) => Results.Ok(await ReadAsync(db, ct));

    internal static async Task<LayoutResponse> ReadAsync(AppDbContext db, CancellationToken ct)
    {
        var parts = await db.Set<Part>().AsNoTracking().OrderBy(p => p.Position).ThenBy(p => p.Name).ToListAsync(ct);
        var counts = await CountsAsync(db, ct);
        var word = await db.Set<BuildingLayout>().Select(l => (BlockWord?)l.BlockWord).FirstOrDefaultAsync(ct) ?? BlockWord.Block;
        return new LayoutResponse(word.ToString(), [.. parts.Select(p => new PartResponse(p.Id, p.Name, counts.GetValueOrDefault(p.Name)))], counts.Values.Sum());
    }

    /// <summary>
    ///     Returns how many units each part has, by name; the units without a part are under the empty name.
    /// </summary>
    internal static async Task<Dictionary<string, int>> CountsAsync(AppDbContext db, CancellationToken ct) =>
        await db.Set<Unit>().GroupBy(u => u.Part).Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.Count, ct);
}
