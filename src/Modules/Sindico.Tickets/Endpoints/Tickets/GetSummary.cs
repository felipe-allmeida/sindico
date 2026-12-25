using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Service;
using Sindico.Persistence;
using Sindico.Tickets.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

using Sindico.Common.Time;

namespace Sindico.Tickets.Endpoints.Tickets;

/// <summary>
///     Represents how the response commitment was kept in the period the numbers are compared with.
/// </summary>
public sealed record PreviousSummaryResponse(DateOnly From, DateOnly To, int Opened, int OnTime, int Late, int Running, int Overdue, int? OnTimePercent);

/// <param name="Month">The month the period starts in.</param>
/// <param name="From">The first day counted.</param>
/// <param name="To">The last day counted.</param>
/// <param name="Previous">The same counts for the period before, or nothing when no request was opened in it.</param>
public sealed record SummaryResponse(
    string Month, int TargetHours, int Opened, int OnTime, int Late, int Running, int Overdue, int? OnTimePercent,
    DateOnly From, DateOnly To, PreviousSummaryResponse? Previous);

public sealed class GetSummary : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/tickets/summary", Handle).RequireAuthorization().WithTags("Tickets");

    /// <summary>
    ///     Returns how the response commitment was kept for the requests opened in a month or between two dates.
    /// </summary>
    /// <remarks>
    ///     Open to every person of the condo, because the number is the commitment of the manager to the building.
    ///     It carries counts only, never the content of a request. The month follows the Brasília calendar and
    ///     defaults to the current one; <c>from</c> and <c>to</c>, given together, take its place. The target is the
    ///     one in force now; each request is judged against the deadline stamped when it was opened.
    /// </remarks>
    private static async Task<IResult> Handle(string? month, string? from, string? to, AppDbContext db, IServiceTerms contract, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var today = CondoCalendar.DateOf(now);
        var first = new DateOnly(today.Year, today.Month, 1);
        if (!string.IsNullOrEmpty(month)
            && !DateOnly.TryParseExact(month + "-01", "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture,
                System.Globalization.DateTimeStyles.None, out first))
            return TicketErrors.InvalidMonth.ToProblem(http);

        if (Period.Read(from, to, today, Period.MonthOf(first)) is not { } period) return PeriodErrors.Invalid.ToProblem(http);

        var before = period.Previous();
        var (start, end) = (before.Start, period.End);
        var tickets = await db.Set<Ticket>().AsNoTracking().Where(t => t.OpenedAt >= start && t.OpenedAt < end).ToListAsync(ct);
        var s = ResponseSummary.Of(tickets.Where(t => period.Contains(t.OpenedAt)), now);
        var p = ResponseSummary.Of(tickets.Where(t => before.Contains(t.OpenedAt)), now);

        return Results.Ok(new SummaryResponse(
            period.From.ToString("yyyy-MM", System.Globalization.CultureInfo.InvariantCulture), (await contract.CurrentAsync(ct)).ResponseHours,
            s.Opened, s.OnTime, s.Late, s.Running, s.Overdue, s.OnTimePercent, period.From, period.To,
            p.Opened == 0 ? null : new PreviousSummaryResponse(before.From, before.To, p.Opened, p.OnTime, p.Late, p.Running, p.Overdue, p.OnTimePercent)));
    }
}
