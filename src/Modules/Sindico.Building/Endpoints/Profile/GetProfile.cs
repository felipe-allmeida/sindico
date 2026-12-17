using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Profile;

public sealed class GetProfile : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/building/profile", Handle).RequirePermission(Permissions.BuildingRead).WithTags("Building");

    /// <summary>
    ///     Returns what the building has; every answer is no while the team has not answered.
    /// </summary>
    private static async Task<IResult> Handle(AppDbContext db, CancellationToken ct)
    {
        var profile = await db.Set<BuildingProfile>().AsNoTracking().FirstOrDefaultAsync(ct);
        return Results.Ok(profile is null ? BuildingProfileResponse.Empty : BuildingProfileResponse.From(profile));
    }
}
