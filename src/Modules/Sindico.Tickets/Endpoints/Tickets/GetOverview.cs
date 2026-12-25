using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Time;
using Sindico.Persistence;
using Sindico.Tickets.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Tickets.Endpoints.Tickets;

public sealed record StalledResponse(Guid Id, long Number, string Subject, string Status, DateTimeOffset OpenedAt);

public sealed record CategoryCountResponse(string Category, int Count);

/// <summary>
///     Represents the requests of the period the numbers are compared with.
/// </summary>
public sealed record PreviousOverviewResponse(DateOnly From, DateOnly To, int Opened, int Resolved, int? AverageResolutionHours);

/// <param name="Days">How many days the period has.</param>
/// <param name="Stalled">How many requests are not resolved now and were opened more than <c>StalledDays</c> ago, whatever the period.</param>
/// <param name="Oldest">The oldest of them.</param>
/// <param name="ByCategory">The requests opened in the period, by category, the largest first.</param>
/// <param name="AverageResolutionHours">The mean time from opening to resolving, for those resolved in the period.</param>
/// <param name="Previous">The same counts for the period before, or nothing when no request was opened or resolved in it.</param>
public sealed record OverviewResponse(
    int Days, int StalledDays, int Stalled, IReadOnlyList<StalledResponse> Oldest, int Opened,
    IReadOnlyList<CategoryCountResponse> ByCategory, int Resolved, int? AverageResolutionHours,
    DateOnly From, DateOnly To, PreviousOverviewResponse? Previous);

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
    /// <remarks>
    ///     The period is the last <see cref="Days" /> days up to today, or the days from <c>from</c> to <c>to</c>
    ///     when both are given. What stays unresolved is always counted as of now.
    /// </remarks>
    private static async Task<IResult> Handle(string? from, string? to, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var today = CondoCalendar.DateOf(now);
        if (Period.Read(from, to, today, Period.Last(Days, today)) is not { } period) return PeriodErrors.Invalid.ToProblem(http);

        var before = period.Previous();
        var (start, end) = (before.Start, period.End);
        var old = now.AddDays(-StalledDays);

        var stalled = db.Set<Ticket>().AsNoTracking().Where(t => t.Status != TicketStatus.Resolved && t.OpenedAt < old);
        var count = await stalled.CountAsync(ct);
        var oldest = await stalled.OrderBy(t => t.OpenedAt).Take(ListedStalled).ToListAsync(ct);

        var opened = await db.Set<Ticket>().AsNoTracking().Where(t => t.OpenedAt >= start && t.OpenedAt < end)
            .Select(t => new { t.Category, t.OpenedAt }).ToListAsync(ct);
        var resolved = await db.Set<Ticket>().AsNoTracking().Where(t => t.ResolvedAt != null && t.ResolvedAt >= start && t.ResolvedAt < end)
            .Select(t => new Resolution(t.OpenedAt, t.ResolvedAt!.Value)).ToListAsync(ct);
        var categories = opened.Where(t => period.Contains(t.OpenedAt)).GroupBy(t => t.Category).Select(g => new { Category = g.Key, Count = g.Count() }).ToList();
        var (resolvedNow, resolvedBefore) = (resolved.Where(r => period.Contains(r.ResolvedAt)).ToList(), resolved.Where(r => before.Contains(r.ResolvedAt)).ToList());
        var openedBefore = opened.Count(t => before.Contains(t.OpenedAt));

        return Results.Ok(new OverviewResponse(
            period.Days, StalledDays, count,
            [.. oldest.Select(t => new StalledResponse(t.Id, t.Number, t.Subject, t.Status.ToString(), t.OpenedAt))],
            categories.Sum(c => c.Count),
            [.. categories.OrderByDescending(c => c.Count).Select(c => new CategoryCountResponse(c.Category.ToString(), c.Count))],
            resolvedNow.Count, AverageHours(resolvedNow), period.From, period.To,
            openedBefore + resolvedBefore.Count == 0 ? null : new PreviousOverviewResponse(before.From, before.To, openedBefore, resolvedBefore.Count, AverageHours(resolvedBefore))));
    }

    private sealed record Resolution(DateTimeOffset OpenedAt, DateTimeOffset ResolvedAt);

    private static int? AverageHours(IReadOnlyCollection<Resolution> resolved) =>
        resolved.Count == 0 ? null : (int)Math.Round(resolved.Average(r => (r.ResolvedAt - r.OpenedAt).TotalHours));
}
