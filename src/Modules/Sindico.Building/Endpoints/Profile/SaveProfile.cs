using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Profile;

public sealed class SaveProfile : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/building/profile", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Replaces what the building has, creating the profile the first time.
    /// </summary>
    private static async Task<IResult> Handle(BuildingProfileResponse request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var profile = await db.Set<BuildingProfile>().FirstOrDefaultAsync(ct);
        if (profile is null)
        {
            profile = BuildingProfile.Create(clock.GetUtcNow());
            db.Add(profile);
        }

        profile.Change(request.HasElevator, request.HasPipedGas, request.HasGenerator, request.HasPool, request.HasOwnStaff);
        await db.SaveChangesAsync(ct);
        return Results.Ok(BuildingProfileResponse.From(profile));
    }
}
