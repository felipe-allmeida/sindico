using Sindico.Common.Tenancy;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Persistence;

public class AppDbContext(DbContextOptions<AppDbContext> options, ITenantContext tenant, ModelAssemblies assemblies)
    : DbContext(options)
{
    /// <summary>
    ///     Gets the identifier of the condo used by the global query filter.
    /// </summary>
    /// <remarks>
    ///     When there is no current condo this is <see cref="Guid.Empty" />, so no row matches.
    /// </remarks>
    public Guid CurrentCondoId => tenant.CondoId ?? Guid.Empty;

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // The tables of the background jobs, which every module uses, live here.
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
        foreach (var assembly in assemblies.Items)
            modelBuilder.ApplyConfigurationsFromAssembly(assembly);

        var setFilter = typeof(AppDbContext).GetMethod(nameof(SetTenantFilter),
            System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic)!;

        foreach (var entity in modelBuilder.Model.GetEntityTypes().ToList())
            if (typeof(ITenantOwned).IsAssignableFrom(entity.ClrType))
                setFilter.MakeGenericMethod(entity.ClrType).Invoke(this, [modelBuilder]);
    }

    private void SetTenantFilter<T>(ModelBuilder modelBuilder) where T : class, ITenantOwned
    {
        modelBuilder.Entity<T>().HasQueryFilter(e => e.CondoId == CurrentCondoId);
        modelBuilder.Entity<T>().HasIndex(e => e.CondoId);
    }

    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        TenantGuard.Apply(ChangeTracker, tenant);
        return base.SaveChanges(acceptAllChangesOnSuccess);
    }

    public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        TenantGuard.Apply(ChangeTracker, tenant);
        return base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
    }
}
