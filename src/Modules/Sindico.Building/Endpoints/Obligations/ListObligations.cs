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
using Sindico.Common.Time;

namespace Sindico.Building.Endpoints.Obligations;

/// <param name="Pending">The number of open obligations with no due date yet.</param>
public sealed record ObligationsResponse(int Open, int Overdue, int DueSoon, int Pending, IReadOnlyList<ObligationResponse> Items);

public sealed class ListObligations : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/building/obligations", Handle).RequirePermission(Permissions.BuildingRead).WithTags("Building");

    public const int MaxItems = 300;

    /// <summary>
    ///     Returns the obligations of the building with how many are overdue, due soon or still to be dated.
    /// </summary>
    /// <remarks>
    ///     Open obligations with no due date come first, by title, then the other open ones by due date; closed ones
    ///     follow, most recently closed first. Each record of completion says who did the service and the file of its
    ///     proof; who recorded it is named only to the team.
    /// </remarks>
    private static async Task<IResult> Handle(
        AppDbContext db, TimeProvider clock, ClaimsPrincipal session, IStringLocalizer<CatalogItem> catalog, IMemberDirectory members,
        CancellationToken ct)
    {
        var today = CondoCalendar.Today(clock);
        var loaded = await db.Set<Obligation>().AsNoTracking()
            .OrderBy(o => o.ClosedAt != null).ThenBy(o => o.DueDate).Take(MaxItems).ToListAsync(ct);
        List<Obligation> obligations =
        [
            .. loaded.Where(o => !o.IsClosed && o.DueDate is null).OrderBy(o => o.Title, StringComparer.CurrentCulture),
            .. loaded.Where(o => !o.IsClosed && o.DueDate is not null).OrderBy(o => o.DueDate),
            .. loaded.Where(o => o.IsClosed).OrderByDescending(o => o.ClosedAt),
        ];
        var ids = obligations.Select(o => o.Id).ToList();
        var records = await db.Set<ObligationCompletion>().AsNoTracking().Where(c => ids.Contains(c.ObligationId)).ToListAsync(ct);
        var completions = records.ToLookup(c => c.ObligationId);
        var details = await CompletionDetails.LoadAsync(db, members, session, records, ct);
        var summary = ObligationSummary.Of(obligations, today);

        return Results.Ok(new ObligationsResponse(
            summary.Open, summary.Overdue, summary.DueSoon, summary.Pending,
            [.. obligations.Select(o => ObligationResponse.From(o, completions[o.Id], today, catalog, details))]));
    }
}
