using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Persistence;
using Sindico.Units.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Units.Endpoints.My.ListMyUnits;

public sealed record MyUnitResponse(Guid Id, string Part, string Block, string Number, string Kind);

public sealed class ListMyUnits : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/my/units", Handle).RequireAuthorization().WithTags("My");

    /// <summary>
    ///     Lists the units linked to the user of the session.
    /// </summary>
    /// <remarks>
    ///     Needs no permission, because every person sees their own units.
    /// </remarks>
    private static async Task<IResult> Handle(ClaimsPrincipal session, AppDbContext db, CancellationToken ct)
    {
        if (!Guid.TryParse(session.FindFirstValue("sub"), out var userId)) return Results.Ok(Array.Empty<MyUnitResponse>());

        var mine = await (
            from o in db.Set<Occupancy>()
            join u in db.Set<Unit>() on o.UnitId equals u.Id
            where o.UserId == userId
            orderby u.Part, u.Block, u.Number
            select new { u.Id, u.Part, u.Block, u.Number, o.Kind }).ToListAsync(ct);

        return Results.Ok(mine.Select(m => new MyUnitResponse(m.Id, m.Part, m.Block, m.Number, m.Kind.ToString())));
    }
}
