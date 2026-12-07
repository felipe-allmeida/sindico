using System.Security.Claims;
using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Sindico.Common.Time;

namespace Sindico.Building.Endpoints.Obligations.ListObligations;

public sealed record ObligationsResponse(int Open, int Overdue, int DueSoon, IReadOnlyList<ObligationResponse> Items);

public sealed class ListObligations : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/building/obligations", Handle).RequirePermission(Permissions.BuildingRead).WithTags("Building");

    public const int MaxItems = 300;

    /// <summary>
    ///     Returns the obligations of the building with how many are overdue or due soon.
    /// </summary>
    /// <remarks>
    ///     Open obligations come first, by due date; closed ones follow, most recently closed first.
    /// </remarks>
    private static async Task<IResult> Handle(AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = CondoCalendar.Today(clock);
        var loaded = await db.Set<Obligation>().AsNoTracking()
            .OrderBy(o => o.ClosedAt != null).ThenBy(o => o.DueDate).Take(MaxItems).ToListAsync(ct);
        List<Obligation> obligations =
        [
            .. loaded.Where(o => !o.IsClosed),
            .. loaded.Where(o => o.IsClosed).OrderByDescending(o => o.ClosedAt),
        ];
        var ids = obligations.Select(o => o.Id).ToList();
        var completions = (await db.Set<ObligationCompletion>().AsNoTracking().Where(c => ids.Contains(c.ObligationId)).ToListAsync(ct))
            .ToLookup(c => c.ObligationId);
        var summary = ObligationSummary.Of(obligations, today);

        return Results.Ok(new ObligationsResponse(
            summary.Open, summary.Overdue, summary.DueSoon,
            [.. obligations.Select(o => ObligationResponse.From(o, completions[o.Id], today))]));
    }
}
