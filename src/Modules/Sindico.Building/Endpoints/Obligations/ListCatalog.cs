using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Localization;

namespace Sindico.Building.Endpoints.Obligations;

/// <summary>
///     Represents an item of the obligation catalog as the building sees it.
/// </summary>
/// <param name="Requires">The equipment the building must have, by name.</param>
/// <param name="Applies">Whether the building has that equipment.</param>
/// <param name="ChosenByDefault">Whether the item comes already chosen when the agenda is built.</param>
/// <param name="InAgenda">Whether the building has an open obligation made from the item.</param>
/// <param name="CancelReason">The reason of the most recent cancelled obligation of the item, while it is not in the agenda.</param>
public sealed record CatalogItemResponse(
    string Key, string Title, string Category, int RecurrenceMonths, int LeadDays, string Source, string Basis, string Stage,
    IReadOnlyList<string> Requires, bool Applies, bool ChosenByDefault, bool InAgenda, string? CancelReason);

public sealed class ListCatalog : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/building/obligations/catalog", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Returns the obligation catalog, marking what applies to the building and what is already in its agenda.
    /// </summary>
    private static async Task<IResult> Handle(AppDbContext db, IStringLocalizer<CatalogItem> text, CancellationToken ct)
    {
        var profile = await db.Set<BuildingProfile>().AsNoTracking().FirstOrDefaultAsync(ct);
        var has = profile?.Equipment ?? Equipment.None;
        var linked = await db.Set<Obligation>().AsNoTracking().Where(o => o.CatalogKey != null)
            .Select(o => new { o.CatalogKey, o.ClosedAt, o.CancelReason }).ToListAsync(ct);
        var open = linked.Where(o => o.ClosedAt is null).Select(o => o.CatalogKey!).ToHashSet();
        var reasons = linked.Where(o => o.CancelReason is not null).OrderByDescending(o => o.ClosedAt)
            .GroupBy(o => o.CatalogKey!).ToDictionary(g => g.Key, g => g.First().CancelReason);

        return Results.Ok(ObligationCatalog.Items.Select(i => new CatalogItemResponse(
            i.Key, text[i.Title].Value, i.Category.ToString(), i.RecurrenceMonths, i.LeadDays, i.Source.ToString(), text[i.Basis].Value,
            i.Stage.ToString(), [.. Enum.GetValues<Equipment>().Where(e => e != Equipment.None && i.Requires.HasFlag(e)).Select(e => e.ToString())],
            ObligationCatalog.Applies(i, has), ObligationCatalog.ChosenByDefault(i, has), open.Contains(i.Key),
            open.Contains(i.Key) ? null : reasons.GetValueOrDefault(i.Key))).ToList());
    }
}
