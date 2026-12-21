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

public sealed record AddFromCatalogRequest(IReadOnlyList<string>? Keys);

public sealed class AddFromCatalog : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/building/obligations/catalog", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Adds the chosen items of the catalog to the agenda of the building, with no due date yet.
    /// </summary>
    /// <remarks>
    ///     <para>
    ///         An item already open in the agenda is skipped; an unknown key refuses the whole request. The title is
    ///         written in the language of the request.
    ///     </para>
    ///     <para>
    ///         When another request adds the same item at the same time, the unique index refuses the second one; the
    ///         request is then tried once more, skipping what is now open.
    ///     </para>
    /// </remarks>
    private static async Task<IResult> Handle(
        AddFromCatalogRequest request, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, HttpContext http,
        IStringLocalizer<CatalogItem> text, CancellationToken ct)
    {
        var keys = (request.Keys ?? []).Distinct().ToList();
        if (keys.Count == 0) return BuildingErrors.NothingChosen.ToProblem(http);
        var items = keys.Select(ObligationCatalog.Find).ToList();
        if (items.Any(i => i is null)) return BuildingErrors.UnknownCatalogItem.ToProblem(http);

        for (var attempt = 1; ; attempt++)
        {
            var open = await db.Set<Obligation>().AsNoTracking()
                .Where(o => o.ClosedAt == null && o.CatalogKey != null && keys.Contains(o.CatalogKey))
                .Select(o => o.CatalogKey!).ToListAsync(ct);
            var created = items.Where(i => !open.Contains(i!.Key))
                .Select(i => Obligation.Pending(
                    text[i!.Title].Value, i.Category, i.RecurrenceMonths, i.LeadDays, i.Key, session.UserId(), clock.GetUtcNow()))
                .ToList();
            db.AddRange(created);
            try
            {
                await db.SaveChangesAsync(ct);
                var today = CondoCalendar.Today(clock);
                return Results.Ok(created.Select(o => ObligationResponse.From(o, [], today, text)).ToList());
            }
            catch (DbUpdateException e) when (e.IsUniqueViolation())
            {
                // The refused save leaves the new obligations and the change log rows written for them in the context;
                // the retry starts from a clean one, or the log would record obligations that were never stored.
                db.ChangeTracker.Clear();
                if (attempt == 2) return BuildingErrors.AgendaChanged.ToProblem(http);
            }
        }
    }
}
