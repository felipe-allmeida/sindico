using Sindico.Common.Security;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Infrastructure;

public sealed class MemberDirectory(AppDbContext db) : IMemberDirectory
{
    public Task<bool> IsMemberAsync(Guid userId, CancellationToken ct) =>
        db.Set<Membership>().AnyAsync(m => m.UserId == userId, ct);

    public async Task<IReadOnlyDictionary<Guid, string>> NamesAsync(IReadOnlyCollection<Guid> userIds, CancellationToken ct) =>
        await db.Set<User>().Where(u => userIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.Name, ct);

    public async Task<IReadOnlyDictionary<Guid, string>> RolesAsync(IReadOnlyCollection<Guid> userIds, CancellationToken ct) =>
        (await db.Set<Membership>().Where(m => userIds.Contains(m.UserId)).Select(m => new { m.UserId, m.Role }).ToListAsync(ct))
            .ToDictionary(m => m.UserId, m => m.Role.ToString());
}
