using System.Globalization;
using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Time;
using Sindico.Finance.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Finance.Endpoints.Entries;

public sealed record StatementResponse(
    string Month, long IncomeCents, long ExpenseCents, long ResultCents, int Expenses, int WithReceipt,
    int? ReceiptPercent, IReadOnlyList<string> Accounts, IReadOnlyList<EntryResponse> Entries,
    IReadOnlyList<UnitPaymentsResponse> UnitPayments);

/// <summary>
///     Represents what the units of one account paid in the month, summed, for who may not read each payment.
/// </summary>
public sealed record UnitPaymentsResponse(string Account, int Count, long Cents);

public sealed class GetStatement : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/finance/statement", Handle).RequirePermission(Permissions.FinanceRead).WithTags("Finance");

    /// <summary>
    ///     Returns the entries of a month with the totals and how many expenses have a receipt.
    /// </summary>
    /// <remarks>
    ///     The month defaults to the current one in the Brasília calendar. Cancelled entries are listed and left out
    ///     of the totals. A person who does not record the accounts gets only the general account and the accounts of
    ///     their own parts, in the entries and in the money totals. The count of expenses with a receipt is always of
    ///     the whole building, because it is a commitment shown to everyone and reveals no amount. What each unit paid
    ///     is personal: who does not record the accounts gets those payments as one count and one sum, inside the
    ///     totals, and never one by one.
    /// </remarks>
    private static async Task<IResult> Handle(
        string? month, AppDbContext db, IPartDirectory parts, TimeProvider clock, ClaimsPrincipal session, HttpContext http,
        CancellationToken ct)
    {
        if (FinanceSession.ParseMonth(month, CondoCalendar.Today(clock)) is not { } first)
            return FinanceErrors.InvalidMonth.ToProblem(http);

        var next = first.AddMonths(1);
        var entries = await db.Set<LedgerEntry>().AsNoTracking()
            .Where(e => e.Date >= first && e.Date < next)
            .OrderByDescending(e => e.Date).ThenByDescending(e => e.RecordedAt)
            .ToListAsync(ct);
        var readable = await session.ReadablePartsAsync(parts, ct);
        var building = MonthTotals.Of(entries);
        var shown = entries.Where(e => readable.Reads(e.Account)).ToList();
        var totals = MonthTotals.Of(shown);
        var units = session.Can(Permissions.FinanceWrite) ? [] : shown.Where(e => e.Unit is not null).ToList();
        var paid = units.Where(e => !e.IsVoided).ToList();

        return Results.Ok(new StatementResponse(
            first.ToString("yyyy-MM", CultureInfo.InvariantCulture), totals.IncomeCents, totals.ExpenseCents,
            totals.ResultCents, building.Expenses, building.WithReceipt, building.ReceiptPercent, readable ?? await parts.AllAsync(ct),
            [.. shown.Except(units).Select(EntryResponse.From)],
            [.. paid.GroupBy(e => e.Account).OrderBy(g => g.Key, StringComparer.Ordinal)
                .Select(g => new UnitPaymentsResponse(g.Key, g.Count(), g.Sum(e => e.AmountCents)))]));
    }
}
