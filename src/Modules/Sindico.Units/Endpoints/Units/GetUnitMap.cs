using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Units.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Units.Endpoints.Units;

/// <summary>
///     Represents a unit on the map of its tower.
/// </summary>
/// <param name="Group">The line it is drawn on (<see cref="FloorPlan.GroupOf" />).</param>
/// <param name="People">How many people are linked to it.</param>
/// <param name="MissingPhone">Whether one of them has no phone registered.</param>
public sealed record MapUnitResponse(Guid Id, string Number, string Group, int People, bool MissingPhone);

/// <summary>
///     Represents how many units of the building there are and how many lack something.
/// </summary>
public sealed record UnitCountsResponse(int All, int Empty, int MissingPhone);

/// <summary>
///     Represents the building as the list of units opens: its condos, the towers of one of them and the units of one
///     tower.
/// </summary>
/// <param name="BlockWord">How the building calls its constructions: <c>Block</c> or <c>Tower</c>.</param>
/// <param name="Parts">The condos that share the building; empty for a single condo.</param>
/// <param name="Part">The condo shown.</param>
/// <param name="Blocks">The towers of the condo shown that have units.</param>
/// <param name="Block">The tower shown.</param>
/// <param name="Units">The units of the tower shown, in reading order.</param>
public sealed record UnitMapResponse(
    string BlockWord, IReadOnlyList<string> Parts, UnitCountsResponse Counts, string Part, IReadOnlyList<string> Blocks, string Block,
    IReadOnlyList<MapUnitResponse> Units);

public sealed class GetUnitMap : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/units/map", Handle).RequirePermission(Permissions.UnitsRead).WithTags("Units");

    /// <summary>
    ///     Returns one tower of the building, unit by unit, with the counts of the whole building.
    /// </summary>
    /// <remarks>
    ///     No name leaves here: a unit says only how many people it has and whether a phone is missing. An unknown
    ///     condo or tower opens the first one, so the screen always has something to draw.
    /// </remarks>
    private static async Task<IResult> Handle(string? part, string? block, AppDbContext db, IMemberContacts contacts, CancellationToken ct)
    {
        var parts = await db.Set<Part>().OrderBy(p => p.Position).ThenBy(p => p.Name).Select(p => p.Name).ToListAsync(ct);
        var word = await db.Set<BuildingLayout>().Select(l => (BlockWord?)l.BlockWord).FirstOrDefaultAsync(ct) ?? BlockWord.Block;
        var shownPart = PartLabel.Normalize(part);
        if (!parts.Contains(shownPart)) shownPart = parts.FirstOrDefault() ?? "";

        var blocks = (await db.Set<Unit>().Where(u => u.Part == shownPart).Select(u => u.Block).Distinct().ToListAsync(ct))
            .Order(UnitNumberComparer.Instance).ToList();
        var shownBlock = UnitLabel.Normalize(block);
        if (!blocks.Contains(shownBlock)) shownBlock = blocks.FirstOrDefault() ?? "";

        var withoutPhone = (await contacts.WithoutPhoneAsync(ct)).ToList();
        var all = await db.Set<Unit>().CountAsync(ct);
        var occupied = await db.Set<Occupancy>().Select(o => o.UnitId).Distinct().CountAsync(ct);
        var missing = await db.Set<Occupancy>().Where(o => withoutPhone.Contains(o.UserId)).Select(o => o.UnitId).Distinct().CountAsync(ct);

        var units = await db.Set<Unit>().Where(u => u.Part == shownPart && u.Block == shownBlock).Select(u => new { u.Id, u.Number }).ToListAsync(ct);
        var people = await (
            from o in db.Set<Occupancy>()
            join u in db.Set<Unit>() on o.UnitId equals u.Id
            where u.Part == shownPart && u.Block == shownBlock
            select new { o.UnitId, o.UserId }).ToListAsync(ct);
        var byUnit = people.ToLookup(p => p.UnitId, p => p.UserId);
        var lacking = withoutPhone.ToHashSet();
        var runsOn = FloorPlan.RunsOn(units.Select(u => u.Number));

        return Results.Ok(new UnitMapResponse(word.ToString(), parts, new UnitCountsResponse(all, all - occupied, missing), shownPart, blocks, shownBlock,
            [.. units.OrderBy(u => u.Number, UnitNumberComparer.Instance).Select(u => new MapUnitResponse(
                u.Id, u.Number, FloorPlan.GroupOf(u.Number, runsOn), byUnit[u.Id].Count(), byUnit[u.Id].Any(lacking.Contains)))]));
    }
}
