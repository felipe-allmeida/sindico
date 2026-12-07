using Sindico.Common.Security;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Infrastructure;

public sealed class MemberDirectory(AppDbContext db) : IMemberDirectory
{
    public Task<bool> IsMemberAsync(Guid userId, CancellationToken ct) =>
        db.Set<Membership>().AnyAsync(m => m.UserId == userId, ct);
}
