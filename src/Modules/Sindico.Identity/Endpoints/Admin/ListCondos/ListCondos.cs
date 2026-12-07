using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Identity.Domain;
using Sindico.Identity.Infrastructure;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Endpoints.Admin.ListCondos;

/// <summary>
///     One condo as the administrator sees it in the list.
/// </summary>
public sealed record AdminCondoResponse(
    Guid Id, string Name, DateTimeOffset CreatedAt, IReadOnlyList<string> Managers, int People, int Units);

/// <summary>
///     Lists every condo of the service for the administrator.
/// </summary>
public sealed class ListCondos : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/admin/condos", Handle).RequireAdmin().WithTags("Admin");

    /// <summary>
    ///     Returns the condos by name, each with its managers and how many people and units it has.
    /// </summary>
    /// <remarks>
    ///     Reads across condos on purpose: the administrator session belongs to none of them.
    /// </remarks>
    private static async Task<IResult> Handle(AppDbContext db, IUnitCensus census, CancellationToken ct)
    {
        var condos = await db.Set<Condo>().OrderBy(c => c.Name).ThenBy(c => c.Id).ToListAsync(ct);
        var members = await (
            from m in db.Set<Membership>().IgnoreQueryFilters()
            join u in db.Set<User>() on m.UserId equals u.Id
            select new { m.CondoId, m.Role, u.Name }).ToListAsync(ct);
        var units = await census.PerCondoAsync(ct);

        var byCondo = members.ToLookup(m => m.CondoId);
        return Results.Ok(condos.Select(c => new AdminCondoResponse(
            c.Id, c.Name, c.CreatedAt,
            byCondo[c.Id].Where(m => m.Role == Role.Manager).Select(m => m.Name).Order(StringComparer.Ordinal).ToList(),
            byCondo[c.Id].Count(),
            units.GetValueOrDefault(c.Id))).ToList());
    }
}
