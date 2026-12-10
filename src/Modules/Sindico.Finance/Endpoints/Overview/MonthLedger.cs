using Sindico.Finance.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Finance.Endpoints.Overview;

/// <summary>
///     Represents the entries of a month with the months the findings compare it to.
/// </summary>
/// <param name="Month">The first day of the month.</param>
/// <param name="Entries">The entries of the month and of the months before it that the rules look at.</param>
public sealed record MonthLedger(DateOnly Month, IReadOnlyList<LedgerEntry> Entries)
{
    public IEnumerable<LedgerEntry> Current => Entries.Where(e => e.Date >= Month);
    public IEnumerable<LedgerEntry> Previous => Entries.Where(e => e.Date < Month && e.Date >= Month.AddMonths(-1));

    /// <summary>
    ///     Returns what departs from the usual in the month.
    /// </summary>
    public IReadOnlyList<Finding> Findings() => Anomalies.Of(Month, Entries);

    public static async Task<MonthLedger> LoadAsync(AppDbContext db, DateOnly month, CancellationToken ct)
    {
        var (from, next) = (month.AddMonths(-Anomalies.HistoryMonths), month.AddMonths(1));
        var entries = await db.Set<LedgerEntry>().AsNoTracking().Where(e => e.Date >= from && e.Date < next).ToListAsync(ct);
        return new MonthLedger(month, entries);
    }
}
