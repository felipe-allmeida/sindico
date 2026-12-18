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
    /// <remarks>
    ///     The site saves each answer as it is ticked, so two answers can create the profile at the same moment; the
    ///     one refused by the unique profile of the condo is saved again over the profile the other created.
    /// </remarks>
    private static async Task<IResult> Handle(BuildingProfileResponse request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        for (var attempt = 1; ; attempt++)
        {
            var profile = await db.Set<BuildingProfile>().FirstOrDefaultAsync(ct);
            if (profile is null)
            {
                profile = BuildingProfile.Create(clock.GetUtcNow());
                db.Add(profile);
            }

            profile.Change(request.HasElevator, request.HasPipedGas, request.HasGenerator, request.HasPool, request.HasOwnStaff);
            try
            {
                await db.SaveChangesAsync(ct);
                return Results.Ok(BuildingProfileResponse.From(profile));
            }
            catch (DbUpdateException e) when (attempt == 1 && e.IsUniqueViolation())
            {
                // The refused profile and its change log rows stay in the context; the second try starts clean.
                db.ChangeTracker.Clear();
            }
        }
    }
}
