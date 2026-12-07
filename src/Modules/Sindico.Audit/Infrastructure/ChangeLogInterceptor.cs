using System.Reflection;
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
///     Only entities implementing <see cref="IChangeTracked" /> are logged. Values of properties marked with <see
///     cref="SensitiveAttribute" /> are replaced by <see cref="Redacted" />.
/// </remarks>
public sealed class ChangeLogInterceptor(AuditContext audit, TimeProvider clock) : SaveChangesInterceptor
{
    public const string Redacted = "***";

    /// <inheritdoc />
    public override InterceptionResult<int> SavingChanges(DbContextEventData eventData, InterceptionResult<int> result)
    {
        Append(eventData.Context);
        return base.SavingChanges(eventData, result);
    }

    /// <inheritdoc />
    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default)
    {
        Append(eventData.Context);
        return base.SavingChangesAsync(eventData, result, cancellationToken);
    }

    private void Append(DbContext? db)
    {
        if (db is null) return;

        var entries = db.ChangeTracker.Entries<IChangeTracked>()
            .Where(e => e.State is EntityState.Added or EntityState.Modified or EntityState.Deleted)
            .ToList();

        foreach (var entry in entries)
        {
            var changes = Describe(entry);
            if (entry.State == EntityState.Modified && changes.Count == 0) continue;

            db.Add(new ChangeLogEntry(
                CondoOf(entry),
                audit.ActorUserId,
                audit.Source,
                entry.Metadata.ClrType.Name,
                entry.Property("Id").CurrentValue?.ToString() ?? "",
                entry.State.ToString(),
                JsonSerializer.Serialize(changes),
                clock.GetUtcNow()));
        }
    }

    private static Guid CondoOf(EntityEntry entry) => entry.Entity switch
    {
        ITenantOwned owned => owned.CondoId,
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
