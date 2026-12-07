using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Units.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Units.Endpoints.Units.ListUnits;

public sealed record UnitResidentResponse(Guid UserId, string Kind);
public sealed record UnitResponse(Guid Id, string Part, string Block, string Number, IReadOnlyList<UnitResidentResponse> Residents);

public sealed class ListUnits : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/units", Handle).RequirePermission(Permissions.UnitsRead).WithTags("Units");

    /// <summary>
    ///     Lists the units of the condo with the identifiers of the people linked to each one.
    /// </summary>
    /// <remarks>
    ///     Names and e-mails are not returned here; they come from <c>/members</c>, which has its own permission.
    /// </remarks>
    private static async Task<IResult> Handle(AppDbContext db, CancellationToken ct)
    {
        var units = await db.Set<Unit>().OrderBy(u => u.Block).ThenBy(u => u.Number).ToListAsync(ct);
        var residents = (await db.Set<Occupancy>().OrderBy(o => o.CreatedAt).ThenBy(o => o.Id).ToListAsync(ct))
            .ToLookup(o => o.UnitId);

        return Results.Ok(units
            .OrderBy(u => u.Part, StringComparer.Ordinal).ThenBy(u => u.Block, StringComparer.Ordinal).ThenBy(u => u.Number, UnitNumberComparer.Instance)
            .Select(u => new UnitResponse(u.Id, u.Part, u.Block, u.Number,
                residents[u.Id].Select(o => new UnitResidentResponse(o.UserId, o.Kind.ToString())).ToList())));
    }
}

/// <summary>
///     Orders unit numbers the way a person reads them: "2" before "10", and "101A" after "101".
/// </summary>
public sealed class UnitNumberComparer : IComparer<string>
{
    public static readonly UnitNumberComparer Instance = new();

    public int Compare(string? x, string? y)
    {
        var (nx, ny) = (Leading(x ?? ""), Leading(y ?? ""));
        if (nx is not null && ny is not null && nx != ny) return nx.Value.CompareTo(ny.Value);
        if (nx is null != ny is null) return nx is null ? 1 : -1;
        return string.CompareOrdinal(x, y);
    }

    private static long? Leading(string s)
    {
        var digits = s.TakeWhile(char.IsAsciiDigit).Take(18).ToArray();
        return digits.Length == 0 ? null : long.Parse(digits, System.Globalization.CultureInfo.InvariantCulture);
    }
}
