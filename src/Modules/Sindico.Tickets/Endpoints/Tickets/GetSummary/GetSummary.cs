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

namespace Sindico.Tickets.Endpoints.Tickets.GetSummary;

public sealed record SummaryResponse(
    string Month, int TargetHours, int Opened, int OnTime, int Late, int Running, int Overdue, int? OnTimePercent);

public sealed class GetSummary : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/tickets/summary", Handle).RequireAuthorization().WithTags("Tickets");

    /// <summary>
    ///     Returns how the response commitment was kept for the requests opened in a month.
    /// </summary>
    /// <remarks>
    ///     Open to every person of the condo, because the number is the commitment of the manager to the building.
    ///     It carries counts only, never the content of a request. The month follows the Brasília calendar and
    ///     defaults to the current one. The target is the one in force now; each request is judged against the
    ///     deadline stamped when it was opened.
    /// </remarks>
    private static async Task<IResult> Handle(string? month, AppDbContext db, IServiceTerms contract, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var today = CondoCalendar.DateOf(now);
        var first = new DateOnly(today.Year, today.Month, 1);
        if (!string.IsNullOrEmpty(month)
            && !DateOnly.TryParseExact(month + "-01", "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture,
                System.Globalization.DateTimeStyles.None, out first))
            return TicketErrors.InvalidMonth.ToProblem(http);

        var from = CondoCalendar.StartOf(first);
        var to = CondoCalendar.StartOf(first.AddMonths(1));
        var tickets = await db.Set<Ticket>().Where(t => t.OpenedAt >= from && t.OpenedAt < to).ToListAsync(ct);
        var s = ResponseSummary.Of(tickets, now);

        return Results.Ok(new SummaryResponse(
            first.ToString("yyyy-MM", System.Globalization.CultureInfo.InvariantCulture), (await contract.CurrentAsync(ct)).ResponseHours,
            s.Opened, s.OnTime, s.Late, s.Running, s.Overdue, s.OnTimePercent));
    }
}
