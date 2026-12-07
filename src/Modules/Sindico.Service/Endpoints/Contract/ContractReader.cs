using System.Globalization;
using Sindico.Common.Time;
using Sindico.Persistence;
using Sindico.Service.Domain;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Service.Endpoints.Contract;

internal static class ContractReader
{
    /// <summary>
    ///     Returns the first day of a month written as <c>yyyy-MM</c>, the current month when nothing was given, or
    ///     <see langword="null" /> when the text is not a month.
    /// </summary>
    public static DateOnly? MonthOf(string? month, TimeProvider clock)
    {
        var today = CondoCalendar.Today(clock);
        if (string.IsNullOrEmpty(month)) return new DateOnly(today.Year, today.Month, 1);
        return DateOnly.TryParseExact(month + "-01", "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var first)
            ? first : null;
    }

    /// <summary>
    ///     Returns the contract of the condo with how each written commitment was marked in a month.
    /// </summary>
    /// <remarks>
    ///     A written commitment taken out of the contract is listed only in the months it was marked in.
    /// </remarks>
    public static async Task<ContractResponse> ReadAsync(AppDbContext db, DateOnly month, CancellationToken ct)
    {
        var contract = await db.Set<ServiceContract>().AsNoTracking().FirstOrDefaultAsync(ct);
        var marks = await db.Set<CommitmentMark>().AsNoTracking().Where(m => m.Month == month).ToDictionaryAsync(m => m.CommitmentId, m => m.Kept, ct);
        var marked = marks.Keys.ToList();
        var custom = await db.Set<CustomCommitment>().AsNoTracking()
            .Where(c => c.RemovedAt == null || marked.Contains(c.Id)).OrderBy(c => c.RemovedAt != null).ThenBy(c => c.Position).ThenBy(c => c.CreatedAt).ToListAsync(ct);
        return ContractResponse.From(
            contract, [.. custom.Select(c => new CustomCommitmentResponse(c.Id, c.Text, marks.TryGetValue(c.Id, out var kept) ? kept : null))]);
    }
}
