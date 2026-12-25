using Sindico.Audit.Domain;
using Sindico.Common.Audit;
using Sindico.Common.Tenancy;
using Sindico.Persistence;

namespace Sindico.Audit.Infrastructure;

public sealed class AccessLog(AppDbContext db, AuditContext audit, ITenantContext tenant, TimeProvider clock) : IAccessLog
{
    public async Task RecordAsync(string resource, Guid resourceId, IReadOnlyCollection<string> fields, CancellationToken ct)
    {
        db.Add(new AccessLogEntry(audit.ActorUserId, audit.Source, resource, resourceId,
            string.Join(',', fields.Order(StringComparer.Ordinal)), clock.GetUtcNow()));
        await db.SaveChangesAsync(ct);
    }

    public Task RecordPersonAsync(string resource, Guid personId, IReadOnlyCollection<string> fields, CancellationToken ct) =>
        PersonalRead.IsOfAnother(audit.ActorUserId, personId) ? RecordAsync(resource, personId, fields, ct) : Task.CompletedTask;

    public Task RecordListAsync(string resource, IEnumerable<Guid> people, IReadOnlyCollection<string> fields, CancellationToken ct)
    {
        if (!PersonalRead.HoldsAnother(audit.ActorUserId, people)) return Task.CompletedTask;
        return RecordAsync(resource, tenant.CondoId!.Value, fields, ct);
    }
}
