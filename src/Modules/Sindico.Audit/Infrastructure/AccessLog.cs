using Sindico.Audit.Domain;
using Sindico.Common.Audit;
using Sindico.Persistence;

namespace Sindico.Audit.Infrastructure;

public sealed class AccessLog(AppDbContext db, AuditContext audit, TimeProvider clock) : IAccessLog
{
    public async Task RecordAsync(string resource, Guid resourceId, IReadOnlyCollection<string> fields, CancellationToken ct)
    {
        db.Add(new AccessLogEntry(audit.ActorUserId, audit.Source, resource, resourceId,
            string.Join(',', fields.Order(StringComparer.Ordinal)), clock.GetUtcNow()));
        await db.SaveChangesAsync(ct);
    }
}
