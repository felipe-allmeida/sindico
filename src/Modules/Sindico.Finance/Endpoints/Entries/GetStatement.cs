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

/// <summary>
///     Represents what came in and went out in the period the numbers are compared with.
/// </summary>
public sealed record PreviousStatementResponse(DateOnly From, DateOnly To, long IncomeCents, long ExpenseCents, long ResultCents);

/// <param name="Month">The month the period starts in.</param>
/// <param name="From">The first day of the entries.</param>
/// <param name="To">The last day of the entries.</param>
/// <param name="Previous">The totals of the period before, or nothing when it has no entry the person reads.</param>
public sealed record StatementResponse(
    string Month, long IncomeCents, long ExpenseCents, long ResultCents, int Expenses, int WithReceipt,
    int? ReceiptPercent, IReadOnlyList<string> Accounts, IReadOnlyList<EntryResponse> Entries,
    IReadOnlyList<UnitPaymentsResponse> UnitPayments, DateOnly From, DateOnly To, PreviousStatementResponse? Previous);

/// <summary>
///     Represents what the units of one account paid in the month, summed, for who may not read each payment.
/// </summary>
public sealed record UnitPaymentsResponse(string Account, int Count, long Cents);

public sealed class GetStatement : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/finance/statement", Handle).RequirePermission(Permissions.FinanceRead).WithTags("Finance");

    /// <summary>
    ///     Returns the entries of a month, or of the days between two dates, with the totals and how many expenses
    ///     have a receipt.
    /// </summary>
    /// <remarks>
    ///     The month defaults to the current one in the Brasília calendar; <c>from</c> and <c>to</c>, given together,
    ///     take its place. The totals of the period before follow the same cut by account. Cancelled entries are listed and left out
    ///     of the totals. A person who does not record the accounts gets only the general account and the accounts of
    ///     their own parts, in the entries and in the money totals. The count of expenses with a receipt is always of
    ///     the whole building, because it is a commitment shown to everyone and reveals no amount. What each unit paid
    ///     is personal: who does not record the accounts gets those payments as one count and one sum, inside the
    ///     totals, and never one by one.
    /// </remarks>
    private static async Task<IResult> Handle(
        string? month, string? from, string? to, AppDbContext db, IPartDirectory parts, TimeProvider clock, ClaimsPrincipal session, HttpContext http,
        CancellationToken ct)
    {
        var today = CondoCalendar.Today(clock);
        if (FinanceSession.ParseMonth(month, today) is not { } first)
            return FinanceErrors.InvalidMonth.ToProblem(http);
        if (Period.Read(from, to, today, Period.MonthOf(first)) is not { } period) return PeriodErrors.Invalid.ToProblem(http);

        var before = period.Previous();
        var (start, end) = (before.From, period.To);
        var loaded = await db.Set<LedgerEntry>().AsNoTracking()
            .Where(e => e.Date >= start && e.Date <= end)
            .OrderByDescending(e => e.Date).ThenByDescending(e => e.RecordedAt)
            .ToListAsync(ct);
        var entries = loaded.Where(e => period.Contains(e.Date)).ToList();
        var readable = await session.ReadablePartsAsync(parts, ct);
        var earlier = loaded.Where(e => before.Contains(e.Date) && readable.Reads(e.Account)).ToList();
        var past = MonthTotals.Of(earlier);
        var building = MonthTotals.Of(entries);
        var shown = entries.Where(e => readable.Reads(e.Account)).ToList();
        var totals = MonthTotals.Of(shown);
        var units = session.Can(Permissions.FinanceWrite) ? [] : shown.Where(e => e.Unit is not null).ToList();
        var paid = units.Where(e => !e.IsVoided).ToList();

        return Results.Ok(new StatementResponse(
            period.From.ToString("yyyy-MM", CultureInfo.InvariantCulture), totals.IncomeCents, totals.ExpenseCents,
            totals.ResultCents, building.Expenses, building.WithReceipt, building.ReceiptPercent, readable ?? await parts.AllAsync(ct),
            [.. shown.Except(units).Select(EntryResponse.From)],
            [.. paid.GroupBy(e => e.Account).OrderBy(g => g.Key, StringComparer.Ordinal)
                .Select(g => new UnitPaymentsResponse(g.Key, g.Count(), g.Sum(e => e.AmountCents)))],
            period.From, period.To,
            earlier.Count == 0 ? null : new PreviousStatementResponse(before.From, before.To, past.IncomeCents, past.ExpenseCents, past.ResultCents)));
    }
}
