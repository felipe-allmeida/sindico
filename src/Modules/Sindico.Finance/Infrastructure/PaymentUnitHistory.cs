using Sindico.Common.Security;
using Sindico.Finance.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Finance.Infrastructure;

/// <summary>
///     Answers whether an entry of the accounts names the unit as the one that paid.
/// </summary>
/// <remarks>
///     The statement names a unit by kind and number, such as "AP 101", without the block, so an entry with the
///     same number counts for every unit with that number. Keeping a unit by mistake is safe; losing the record of a
///     payment is not.
/// </remarks>
public sealed class PaymentUnitHistory(AppDbContext db) : IUnitHistory
{
    public Task<bool> HasAnyAsync(UnitRecord unit, CancellationToken ct)
    {
        var suffix = " " + unit.Number;
        return db.Set<LedgerEntry>().AnyAsync(e => e.Unit != null && (e.Unit == unit.Number || e.Unit.EndsWith(suffix)), ct);
    }
}
