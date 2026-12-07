using System.Globalization;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Time;
using Sindico.Persistence;
using Sindico.Service.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Service.Endpoints.Visits.ListVisits;

public sealed class ListVisits : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/service/visits", Handle).RequirePermission(Permissions.ServiceRead).WithTags("Service");

    /// <summary>
    ///     Returns the visits of the weeks of a month and how the visit commitment of the contract was kept.
    /// </summary>
    /// <remarks>
    ///     Open to every person of the condo. The month follows the Brasília calendar and defaults to the current
    ///     one. Cancelled visits are listed with the reason and do not count.
    /// </remarks>
    private static async Task<IResult> Handle(string? month, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var today = CondoCalendar.Today(clock);
        var first = new DateOnly(today.Year, today.Month, 1);
        if (!string.IsNullOrEmpty(month)
            && !DateOnly.TryParseExact(month + "-01", "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out first))
            return ServiceErrors.InvalidMonth.ToProblem(http);

        var (from, to) = (VisitSummary.FirstMonday(first), VisitSummary.EndExclusive(first));
        var visits = await db.Set<Visit>().AsNoTracking()
            .Where(v => v.Date >= from && v.Date < to).OrderByDescending(v => v.Date).ThenByDescending(v => v.RecordedAt).ToListAsync(ct);
        var ids = visits.Select(v => v.Id).ToList();
        var photos = (await db.Set<VisitPhoto>().AsNoTracking().Where(p => ids.Contains(p.VisitId)).ToListAsync(ct)).ToLookup(p => p.VisitId);
        var firstEver = await db.Set<Visit>().Where(v => v.VoidedAt == null).OrderBy(v => v.Date).Select(v => (DateOnly?)v.Date).FirstOrDefaultAsync(ct);
        var terms = (await db.Set<ServiceContract>().AsNoTracking().FirstOrDefaultAsync(ct))?.Contract ?? ContractTerms.Default;
        var next = first.AddMonths(1);
        var inMonth = await db.Set<Visit>().CountAsync(v => v.VoidedAt == null && v.Date >= first && v.Date < next, ct);
        var summary = VisitSummary.Of(
            first, visits.Where(v => !v.IsVoided).Select(v => v.Date), firstEver, today, terms.VisitsCount, terms.VisitsPeriod, inMonth);

        return Results.Ok(new VisitsResponse(
            VisitsResponse.MonthOf(first), [.. summary.Weeks.Select(WeekResponse.From)], summary.Kept, summary.Missed, summary.KeptPercent,
            terms.VisitsCount, terms.VisitsPeriod.ToString(), inMonth,
            [.. visits.Select(v => VisitResponse.From(v, photos[v.Id]))]));
    }
}
