using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Info;

public sealed class RemoveInfo : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/building/info/{id:guid}/remove", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Removes an item, which stops being listed and told to residents.
    /// </summary>
    private static async Task<IResult> Handle(Guid id, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var info = await db.Set<BuildingInfo>().FirstOrDefaultAsync(i => i.Id == id, ct);
        if (info is null) return BuildingErrors.InfoNotFound.ToProblem(http);
        if (info.Remove(clock.GetUtcNow()) is { } error) return error.ToProblem(http);

        await db.SaveChangesAsync(ct);
        return Results.NoContent();
    }
}
