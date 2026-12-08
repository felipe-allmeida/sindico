using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Tickets.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Tickets.Endpoints.Tickets;

public sealed record StalledResponse(Guid Id, long Number, string Subject, string Status, DateTimeOffset OpenedAt);

public sealed record CategoryCountResponse(string Category, int Count);

/// <param name="Stalled">How many requests are not resolved and were opened more than <c>StalledDays</c> ago.</param>
/// <param name="Oldest">The oldest of them.</param>
/// <param name="ByCategory">The requests opened in the last <c>Days</c>, by category, the largest first.</param>
/// <param name="AverageResolutionHours">The mean time from opening to resolving, for those resolved in the period.</param>
public sealed record OverviewResponse(
    int Days, int StalledDays, int Stalled, IReadOnlyList<StalledResponse> Oldest, int Opened,
    IReadOnlyList<CategoryCountResponse> ByCategory, int Resolved, int? AverageResolutionHours);

public sealed class GetOverview : IEndpoint
{
    public const int Days = 30;
    public const int StalledDays = 3;
    public const int ListedStalled = 5;

    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/tickets/overview", Handle).RequirePermission(Permissions.TicketsHandle).WithTags("Tickets");

    /// <summary>
    ///     Returns what the team has to look at: requests that stay unresolved, what people complain about and how
    ///     long a request takes to be resolved.
    /// </summary>
    private static async Task<IResult> Handle(AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var from = now.AddDays(-Days);
        var old = now.AddDays(-StalledDays);

        var stalled = db.Set<Ticket>().AsNoTracking().Where(t => t.Status != TicketStatus.Resolved && t.OpenedAt < old);
        var count = await stalled.CountAsync(ct);
        var oldest = await stalled.OrderBy(t => t.OpenedAt).Take(ListedStalled).ToListAsync(ct);

        var categories = await db.Set<Ticket>().AsNoTracking().Where(t => t.OpenedAt >= from)
            .GroupBy(t => t.Category).Select(g => new { Category = g.Key, Count = g.Count() }).ToListAsync(ct);
        var resolved = await db.Set<Ticket>().AsNoTracking().Where(t => t.ResolvedAt != null && t.ResolvedAt >= from)
            .Select(t => new { t.OpenedAt, t.ResolvedAt }).ToListAsync(ct);
        int? average = resolved.Count == 0 ? null : (int)Math.Round(resolved.Average(r => (r.ResolvedAt!.Value - r.OpenedAt).TotalHours));

        return Results.Ok(new OverviewResponse(
            Days, StalledDays, count,
            [.. oldest.Select(t => new StalledResponse(t.Id, t.Number, t.Subject, t.Status.ToString(), t.OpenedAt))],
            categories.Sum(c => c.Count),
            [.. categories.OrderByDescending(c => c.Count).Select(c => new CategoryCountResponse(c.Category.ToString(), c.Count))],
            resolved.Count, average));
    }
}
