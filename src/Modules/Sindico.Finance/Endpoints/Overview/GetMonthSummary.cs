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

namespace Sindico.Finance.Endpoints.Overview;

public sealed record PreviousMonthResponse(long IncomeCents, long ExpenseCents);

public sealed record CategoryChangeResponse(string Category, long Cents, long PreviousCents);

public sealed record FindingResponse(
    string Key, string Kind, string Account, long AmountCents, long? ReferenceCents, string? CompetenceMonth,
    IReadOnlyList<EntryResponse> Entries, string? Verdict, string Note, DateTimeOffset? ReviewedAt);

public sealed record MonthSummaryResponse(
    string Month, IReadOnlyList<string> Accounts, long IncomeCents, long ExpenseCents, long ResultCents, int Entries,
    PreviousMonthResponse? Previous, IReadOnlyList<EntryResponse> TopExpenses, IReadOnlyList<CategoryChangeResponse> Changes,
    IReadOnlyList<FindingResponse>? Findings);

public sealed class GetMonthSummary : IEndpoint
{
    public const int TopExpenses = 5;
    public const int TopChanges = 3;

    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/finance/summary", Handle).RequirePermission(Permissions.FinanceRead).WithTags("Finance");

    /// <summary>
    ///     Returns a month in a few lines: what came in, what went out, the largest expenses, what changed against the
    ///     month before and what departs from the usual.
    /// </summary>
    /// <remarks>
    ///     The month defaults to the current one in the Brasília calendar. With <c>account</c> in the address the
    ///     summary is of that account alone (empty for the general one); without it, of every account the person
    ///     reads. A person who does not record the accounts gets only the general account and the accounts of their
    ///     own parts. The findings are questions still being checked, so only who records the accounts reads them.
    /// </remarks>
    private static async Task<IResult> Handle(
        string? month, string? account, AppDbContext db, IPartDirectory parts, TimeProvider clock, ClaimsPrincipal session,
        HttpContext http, CancellationToken ct)
    {
        if (FinanceSession.ParseMonth(month, CondoCalendar.Today(clock)) is not { } first)
            return FinanceErrors.InvalidMonth.ToProblem(http);

        var readable = await session.ReadablePartsAsync(parts, ct);
        var only = http.Request.Query.ContainsKey("account") ? PartLabel.Normalize(account) : null;
        var all = await MonthLedger.LoadAsync(db, first, ct);
        var ledger = all with { Entries = [.. all.Entries.Where(e => readable.Reads(e.Account) && (only is null || e.Account == only))] };

        var current = ledger.Current.Where(e => !e.IsVoided).ToList();
        var previous = ledger.Previous.Where(e => !e.IsVoided).ToList();
        var (totals, before) = (MonthTotals.Of(current), MonthTotals.Of(previous));
        var top = current.Where(e => e.Kind == EntryKind.Expense).OrderByDescending(e => e.AmountCents).ThenBy(e => e.Date).Take(TopExpenses);

        return Results.Ok(new MonthSummaryResponse(
            first.ToString("yyyy-MM", CultureInfo.InvariantCulture), readable ?? await parts.AllAsync(ct),
            totals.IncomeCents, totals.ExpenseCents, totals.ResultCents, current.Count,
            previous.Count == 0 ? null : new PreviousMonthResponse(before.IncomeCents, before.ExpenseCents),
            [.. top.Select(EntryResponse.From)], previous.Count == 0 ? [] : Changes(current, previous),
            session.Can(Permissions.FinanceWrite) ? await FindingsAsync(db, ledger, ct) : null));
    }

    /// <summary>
    ///     Returns the expense categories that changed the most against the month before, largest change first.
    /// </summary>
    public static IReadOnlyList<CategoryChangeResponse> Changes(IEnumerable<LedgerEntry> current, IEnumerable<LedgerEntry> previous)
    {
        static Dictionary<EntryCategory, long> ByCategory(IEnumerable<LedgerEntry> entries) => entries
            .Where(e => !e.IsVoided && e.Kind == EntryKind.Expense).GroupBy(e => e.Category).ToDictionary(g => g.Key, g => g.Sum(e => e.AmountCents));

        var (now, before) = (ByCategory(current), ByCategory(previous));
        return [.. now.Keys.Union(before.Keys)
            .Select(c => new CategoryChangeResponse(c.ToString(), now.GetValueOrDefault(c), before.GetValueOrDefault(c)))
            .Where(c => c.Cents != c.PreviousCents)
            .OrderByDescending(c => Math.Abs(c.Cents - c.PreviousCents)).ThenBy(c => c.Category, StringComparer.Ordinal)
            .Take(TopChanges)];
    }

    private static async Task<IReadOnlyList<FindingResponse>> FindingsAsync(AppDbContext db, MonthLedger ledger, CancellationToken ct)
    {
        var findings = ledger.Findings();
        var keys = findings.Select(f => f.Key).ToList();
        var reviews = await db.Set<FindingReview>().AsNoTracking().Where(r => keys.Contains(r.FindingKey)).ToDictionaryAsync(r => r.FindingKey, ct);
        var entries = ledger.Entries.ToDictionary(e => e.Id);

        return [.. findings.Select(f =>
        {
            var review = reviews.GetValueOrDefault(f.Key);
            return new FindingResponse(
                f.Key, f.Kind.ToString(), f.Account, f.AmountCents, f.ReferenceCents,
                f.CompetenceMonth?.ToString("yyyy-MM", CultureInfo.InvariantCulture),
                [.. f.EntryIds.Select(id => EntryResponse.From(entries[id]))], review?.Verdict.ToString(), review?.Note ?? "", review?.ReviewedAt);
        })];
    }
}
