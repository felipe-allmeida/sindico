using Sindico.Common.Security;
using Sindico.Finance.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Finance.Infrastructure;

/// <summary>
///     Keeps the account of the entries and of the imported statements under the name of its part when the team
///     corrects that name.
/// </summary>
/// <remarks>
///     An account is tied to its part by the name. The rows are updated in the database, inside the transaction of
///     whoever changes the parts, and the change log records the part that was renamed, not each entry.
/// </remarks>
public sealed class PartAccounts(AppDbContext db) : IPartObserver
{
    public async Task<bool> IsUsedAsync(string part, CancellationToken ct) =>
        await db.Set<LedgerEntry>().AnyAsync(e => e.Account == part, ct) || await db.Set<StatementImport>().AnyAsync(i => i.Account == part, ct);

    public async Task RenamedAsync(string from, string to, CancellationToken ct)
    {
        await db.Set<LedgerEntry>().Where(e => e.Account == from).ExecuteUpdateAsync(s => s.SetProperty(e => e.Account, to), ct);
        await db.Set<StatementImport>().Where(i => i.Account == from).ExecuteUpdateAsync(s => s.SetProperty(i => i.Account, to), ct);
    }
}
