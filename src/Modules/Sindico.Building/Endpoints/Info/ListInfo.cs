using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Info;

/// <param name="Topic">The topic the item answers, or <see langword="null" /> for one the team created.</param>
public sealed record InfoResponse(Guid Id, string? Topic, string Title, string Text, DateTimeOffset UpdatedAt)
{
    public static InfoResponse From(BuildingInfo i) => new(i.Id, i.Topic, i.Title, i.Text, i.UpdatedAt);
}

public sealed class ListInfo : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/building/info", Handle).RequirePermission(Permissions.BuildingRead).WithTags("Building");

    /// <summary>
    ///     Returns what the team registered about the building, by title. A topic nobody filled in is left out.
    /// </summary>
    private static async Task<IResult> Handle(AppDbContext db, CancellationToken ct)
    {
        var items = await db.Set<BuildingInfo>().AsNoTracking().Where(i => i.RemovedAt == null).OrderBy(i => i.Title).ToListAsync(ct);
        return Results.Ok(items.Select(InfoResponse.From));
    }
}
