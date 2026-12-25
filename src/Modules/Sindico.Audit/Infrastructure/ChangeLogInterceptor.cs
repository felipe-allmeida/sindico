using System.Globalization;
using System.Reflection;
using System.Text.Encodings.Web;
using System.Text.Json;
using Sindico.Audit.Domain;
using Sindico.Common.Audit;
using Sindico.Common.Tenancy;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace Sindico.Audit.Infrastructure;

/// <summary>
///     Writes the change log in the same database operation as the change.
/// </summary>
/// <remarks>
///     <para>
///         Only entities implementing <see cref="IChangeTracked" /> are logged. Values of properties marked with <see
///         cref="SensitiveAttribute" /> are replaced by <see cref="Redacted" />. A change to an entity shared by every
///         condo (<see cref="ISharedChangeTracked" />) is logged under the condo of the request, and not at all when
///         the request has no condo.
///     </para>
///     <para>
///         Each record carries the name of the changed thing as <see cref="ChangeCatalog" /> describes it, read at
///         this moment, the role of who acts and the number of the operation. A read of personal data saved here
///         receives the role of who read as well.
///     </para>
/// </remarks>
public sealed class ChangeLogInterceptor(AuditContext audit, ITenantContext tenant, TimeProvider clock)
    : SaveChangesInterceptor
{
    public const string Redacted = "***";

    /// <summary>
    ///     Writes accents and other letters as they are, so the recorded values can be searched as text.
    /// </summary>
    private static readonly JsonSerializerOptions Readable = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    private sealed record Reference(Type Type, Guid Id);

    private sealed record Draft(ChangeLogEntry Row, string? Name, ChangeKind? Parent, Reference? ParentAt, Reference? Person);

    /// <inheritdoc />
    public override InterceptionResult<int> SavingChanges(DbContextEventData eventData, InterceptionResult<int> result)
    {
        if (eventData.Context is { } db)
        {
            foreach (var draft in Drafts(db))
                db.Add(Named(db, draft, Find(db, draft.ParentAt), Find(db, draft.Person)));
        }
        return base.SavingChanges(eventData, result);
    }

    /// <inheritdoc />
    public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default)
    {
        if (eventData.Context is { } db)
        {
            foreach (var draft in Drafts(db))
            {
                db.Add(Named(db, draft,
                    await FindAsync(db, draft.ParentAt, cancellationToken), await FindAsync(db, draft.Person, cancellationToken)));
            }
        }
        return await base.SavingChangesAsync(eventData, result, cancellationToken);
    }

    private List<Draft> Drafts(DbContext db)
    {
        var role = AuditRoles.Of(audit);
        foreach (var read in db.ChangeTracker.Entries<AccessLogEntry>().Where(e => e.State == EntityState.Added))
            read.Entity.By(role);

        var entries = db.ChangeTracker.Entries<IChangeTracked>()
            .Where(e => e.State is EntityState.Added or EntityState.Modified or EntityState.Deleted)
            .ToList();

        var drafts = new List<Draft>();
        foreach (var entry in entries)
        {
            var changes = Describe(entry);
            if (entry.State == EntityState.Modified && changes.Count == 0) continue;
            if (CondoOf(entry) is not { } condo) continue;

            var row = new ChangeLogEntry(
                condo,
                audit.ActorUserId,
                audit.Source,
                entry.Metadata.ClrType.Name,
                entry.Property("Id").CurrentValue?.ToString() ?? "",
                entry.State.ToString(),
                JsonSerializer.Serialize(changes, Readable),
                clock.GetUtcNow()).In(audit.ActionId, role);

            var kind = ChangeCatalog.Shown.GetValueOrDefault(row.Entity);
            var parent = kind?.Parent is { } name ? ChangeCatalog.Shown[name] : null;
            drafts.Add(new Draft(
                row,
                kind is null ? null : Join(kind.Name.Select(p => Value(entry, p))),
                parent,
                Refer(db, entry, kind?.Parent, kind?.ParentKey),
                kind?.PersonKey is { } key && key != "Id" ? Refer(db, entry, ChangeCatalog.Person, key) : null));
        }
        return drafts;
    }

    /// <summary>
    ///     Gives the record the name of the thing, or of what it belongs to when it has none, and of the person it is about.
    /// </summary>
    private static ChangeLogEntry Named(DbContext db, Draft draft, object? parent, object? person) => draft.Row.Name(
        draft.Name ?? NameOf(db, parent, draft.Parent),
        NameOf(db, person, ChangeCatalog.Shown[ChangeCatalog.Person]));

    private static object? Value(EntityEntry entry, string property) =>
        entry.State == EntityState.Deleted ? entry.Property(property).OriginalValue : entry.Property(property).CurrentValue;

    private static Reference? Refer(DbContext db, EntityEntry entry, string? entity, string? key) =>
        entity is not null && key is not null && Value(entry, key) is Guid id
        && db.Model.GetEntityTypes().FirstOrDefault(t => t.ClrType.Name == entity) is { } type
            ? new Reference(type.ClrType, id)
            : null;

    // Found among what the context already holds, or read from the database through the filter of the condo.
    private static object? Find(DbContext db, Reference? reference) =>
        reference is null ? null : db.Find(reference.Type, reference.Id);

    private static async ValueTask<object?> FindAsync(DbContext db, Reference? reference, CancellationToken ct) =>
        reference is null ? null : await db.FindAsync(reference.Type, [reference.Id], ct);

    private static string? NameOf(DbContext db, object? entity, ChangeKind? kind) =>
        entity is null || kind is null ? null : Join(kind.Name.Select(p => db.Entry(entity).Property(p).CurrentValue));

    private static string? Join(IEnumerable<object?> parts)
    {
        var said = parts.Select(p => Convert.ToString(p, CultureInfo.InvariantCulture)).Where(p => !string.IsNullOrWhiteSpace(p)).ToList();
        return said.Count == 0 ? null : string.Join(' ', said);
    }

    private Guid? CondoOf(EntityEntry entry) => entry.Entity switch
    {
        ITenantOwned owned => owned.CondoId,
        ISharedChangeTracked => tenant.CondoId,
        _ => (Guid)entry.Property("Id").CurrentValue!, // the condo itself
    };

    public static Dictionary<string, object?[]> Describe(EntityEntry entry)
    {
        var changes = new Dictionary<string, object?[]>(StringComparer.Ordinal);
        foreach (var property in entry.Properties)
        {
            if (entry.State == EntityState.Modified && !property.IsModified) continue;

            var sensitive = property.Metadata.PropertyInfo?.GetCustomAttribute<SensitiveAttribute>() is not null;
            object? Show(object? value) => sensitive && value is not null ? Redacted : value;

            changes[property.Metadata.Name] = entry.State switch
            {
                EntityState.Added => [null, Show(property.CurrentValue)],
                EntityState.Deleted => [Show(property.OriginalValue), null],
                _ => [Show(property.OriginalValue), Show(property.CurrentValue)],
            };
        }
        return changes;
    }
}
