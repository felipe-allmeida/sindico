using Sindico.Common.Tenancy;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;

namespace Sindico.Persistence;

/// <summary>
///     Enforces condo ownership when changes are saved.
/// </summary>
/// <remarks>
///     This is the second barrier, after the query filter. New rows without a condo receive the current condo;
///     changing the condo of a row, or writing to another condo's row, throws <see
///     cref="TenantViolationException" />.
/// </remarks>
public static class TenantGuard
{
    public static void Apply(ChangeTracker tracker, ITenantContext tenant)
    {
        foreach (var entry in tracker.Entries<ITenantOwned>())
        {
            if (entry.State is EntityState.Unchanged or EntityState.Detached) continue;

            var condo = entry.Property(nameof(ITenantOwned.CondoId));
            var current = tenant.CondoId;

            if (entry.State == EntityState.Added && entry.Entity.CondoId == Guid.Empty)
            {
                if (current is null)
                    throw new TenantViolationException($"{entry.Metadata.ClrType.Name} has no condo and the request has no condo either.");
                condo.CurrentValue = current.Value;
                continue;
            }

            if (entry.State == EntityState.Modified && condo.IsModified)
                throw new TenantViolationException($"{entry.Metadata.ClrType.Name}: the condo of a row cannot change.");

            if (current is { } c && entry.Entity.CondoId != c)
                throw new TenantViolationException($"{entry.Metadata.ClrType.Name}: write to a row of another condo.");
        }
    }
}
