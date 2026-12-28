using Sindico.Common.Endpoints;
using Sindico.Common.Results;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Units.Domain;
using Sindico.Units.Infrastructure;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Units.Endpoints.Units;

/// <summary>
///     Represents a range of units as the team types it.
/// </summary>
/// <param name="Part">The condo, or nothing in a building that is a single condo.</param>
/// <param name="Blocks">The towers: "A, B", "A-F" or "1-12"; nothing for a building without towers.</param>
/// <param name="First">The first unit, such as "101".</param>
/// <param name="Last">The last unit, such as "1017".</param>
/// <param name="Mode">How the numbers follow: <c>Floor</c> or <c>Sequence</c>; by floor when not said.</param>
/// <param name="Missing">The numbers that do not exist, such as "113, 213".</param>
public sealed record UnitRangeRequest(string? Part, string? Blocks, string? First, string? Last, string? Mode, string? Missing);

/// <summary>
///     Represents one line of what a range creates in each tower.
/// </summary>
/// <param name="Floor">The floor, or nothing when the numbers run on.</param>
/// <param name="Count">How many units the line has, without the ones said not to exist.</param>
public sealed record PlanFloorResponse(int? Floor, string? First, string? Last, int Count);

/// <param name="Fresh">How many units are created in the tower.</param>
/// <param name="Existing">How many already exist and stay as they are.</param>
public sealed record PlanBlockResponse(string Block, int Fresh, int Existing);

/// <summary>
///     Represents what a range of units creates, before or after it is saved.
/// </summary>
/// <param name="CanChooseMode">Whether the two ends can be read both by floor and in sequence.</param>
/// <param name="Mode">How they were read: <c>Floor</c> or <c>Sequence</c>.</param>
/// <param name="Outside">The numbers said not to exist that are not in the range anyway.</param>
public sealed record UnitPlanResponse(
    bool CanChooseMode, string Mode, IReadOnlyList<PlanFloorResponse> Floors, IReadOnlyList<PlanBlockResponse> Blocks, int Fresh, int Existing,
    IReadOnlyList<string> Outside);

public sealed class PlanUnits : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/units/range/plan", Handle).RequirePermission(Permissions.UnitsWrite).WithTags("Units");

    /// <summary>
    ///     Shows what a range of units would create, floor by floor and tower by tower, without saving anything.
    /// </summary>
    private static async Task<IResult> Handle(UnitRangeRequest request, AppDbContext db, PartDirectory parts, HttpContext http, CancellationToken ct)
    {
        var plan = await ReadAsync(request, db, parts, ct);
        return plan.IsSuccess ? Results.Ok(plan.Value!.Response) : plan.Error!.ToProblem(http);
    }

    internal sealed record Planned(string Part, UnitRange Range, IReadOnlyList<(string Block, IReadOnlyList<string> Fresh)> Blocks, UnitPlanResponse Response);

    /// <summary>
    ///     Reads the range and compares it with the units the condo already has.
    /// </summary>
    internal static async Task<Result<Planned>> ReadAsync(UnitRangeRequest request, AppDbContext db, PartDirectory parts, CancellationToken ct)
    {
        RangeMode? mode = null;
        if (!string.IsNullOrWhiteSpace(request.Mode))
        {
            if (!EnumName.TryParse<RangeMode>(request.Mode, out var given)) return UnitErrors.InvalidRangeMode;
            mode = given;
        }

        var part = PartLabel.Normalize(request.Part);
        if (part.Length > PartLabel.MaxLength || !await parts.AcceptsAsync(part, ct)) return UnitErrors.UnknownPart;
        var read = UnitRange.Read(request.Blocks, request.First, request.Last, mode, request.Missing);
        if (!read.IsSuccess) return read.Error!;
        var range = read.Value!;

        var towers = range.Blocks.ToList();
        var existing = (await db.Set<Unit>().Where(u => u.Part == part && towers.Contains(u.Block)).Select(u => new { u.Block, u.Number }).ToListAsync(ct))
            .ToLookup(u => u.Block, u => u.Number);
        var numbers = range.Numbers;
        List<(string, IReadOnlyList<string>)> blocks = [];
        foreach (var block in towers)
        {
            var taken = existing[block].ToHashSet();
            blocks.Add((block, [.. numbers.Where(n => !taken.Contains(n))]));
        }

        var fresh = blocks.Sum(b => b.Item2.Count);
        return new Planned(part, range, blocks, new UnitPlanResponse(
            range.CanChooseMode, range.Mode.ToString(),
            [.. range.Floors.Select(f => new PlanFloorResponse(f.Floor, f.Numbers.FirstOrDefault(), f.Numbers.LastOrDefault(), f.Numbers.Count))],
            [.. blocks.Select(b => new PlanBlockResponse(b.Item1, b.Item2.Count, numbers.Count - b.Item2.Count))],
            fresh, numbers.Count * towers.Count - fresh, range.Outside));
    }
}
