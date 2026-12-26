using System.Security.Claims;
using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Localization;

namespace Sindico.Building.Endpoints.Profile;

/// <summary>
///     Represents the outcome of the first steps of the building.
/// </summary>
/// <param name="Added">How many obligations entered the agenda.</param>
public sealed record OnboardingResponse(int Added);

public sealed class OnboardBuilding : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/building/onboarding", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Saves what the building has and puts in its agenda what the law and the standards ask of it.
    /// </summary>
    /// <remarks>
    ///     <para>
    ///         The answers and the obligations are saved together. The obligations have no due date yet.
    ///     </para>
    ///     <para>
    ///         An item the building already had is skipped, even one that was cancelled, so the choice of the team
    ///         stands. A second request at the same moment is refused by the unique indexes and tried once more.
    ///     </para>
    /// </remarks>
    private static async Task<IResult> Handle(
        BuildingProfileResponse request, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, HttpContext http,
        IStringLocalizer<CatalogItem> text, CancellationToken ct)
    {
        for (var attempt = 1; ; attempt++)
        {
            var now = clock.GetUtcNow();
            var profile = await db.Set<BuildingProfile>().FirstOrDefaultAsync(ct);
            if (profile is null)
            {
                profile = BuildingProfile.Create(now);
                db.Add(profile);
            }

            profile.Change(request.HasElevator, request.HasPipedGas, request.HasGenerator, request.HasPool, request.HasOwnStaff);
            profile.Onboard(now);

            var known = await db.Set<Obligation>().AsNoTracking().Where(o => o.CatalogKey != null)
                .Select(o => o.CatalogKey!).Distinct().ToListAsync(ct);
            var created = ObligationCatalog.Items
                .Where(i => ObligationCatalog.Demanded(i, profile.Equipment) && !known.Contains(i.Key))
                .Select(i => i.ToPending(text, session.UserId(), now)).ToList();
            db.AddRange(created);
            try
            {
                await db.SaveChangesAsync(ct);
                return Results.Ok(new OnboardingResponse(created.Count));
            }
            catch (DbUpdateException e) when (e.IsUniqueViolation())
            {
                // The refused rows and their change log stay in the context; the second try starts clean.
                db.ChangeTracker.Clear();
                if (attempt == 2) return ObligationErrors.AgendaChanged.ToProblem(http);
            }
        }
    }
}
