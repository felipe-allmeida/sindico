using System.Globalization;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Time;
using Sindico.Finance.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Finance.Endpoints.Entries.GetStatement;

public sealed record StatementResponse(
    string Month, long IncomeCents, long ExpenseCents, long ResultCents, int Expenses, int WithReceipt,
    int? ReceiptPercent, IReadOnlyList<EntryResponse> Entries);

public sealed class GetStatement : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/finance/statement", Handle).RequirePermission(Permissions.FinanceRead).WithTags("Finance");

    /// <summary>
    ///     Returns the entries of a month with the totals and how many expenses have a receipt.
    /// </summary>
    /// <remarks>
    ///     The month defaults to the current one in the Brasília calendar. Cancelled entries are listed and left out
    ///     of the totals.
    /// </remarks>
    private static async Task<IResult> Handle(string? month, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        if (FinanceSession.ParseMonth(month, CondoCalendar.Today(clock)) is not { } first)
            return FinanceErrors.InvalidMonth.ToProblem(http);

        var next = first.AddMonths(1);
        var entries = await db.Set<LedgerEntry>().AsNoTracking()
            .Where(e => e.Date >= first && e.Date < next)
            .OrderByDescending(e => e.Date).ThenByDescending(e => e.RecordedAt)
            .ToListAsync(ct);
        var totals = MonthTotals.Of(entries);

        return Results.Ok(new StatementResponse(
            first.ToString("yyyy-MM", CultureInfo.InvariantCulture), totals.IncomeCents, totals.ExpenseCents,
            totals.ResultCents, totals.Expenses, totals.WithReceipt, totals.ReceiptPercent, [.. entries.Select(EntryResponse.From)]));
    }
}
