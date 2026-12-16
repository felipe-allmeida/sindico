using Sindico.Common.Files;
using Sindico.Common.Tenancy;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Sindico.Persistence.Jobs;

/// <summary>
///     Deletes the files nobody needs any more and reports the stored files no table refers to.
/// </summary>
/// <remarks>
///     <para>
///         Runs when the runner starts and then every <see cref="JobOptions.SweepInterval" />. The condos come from
///         the keys of the store, so no read crosses condos: each condo is checked in a scope of its own.
///     </para>
///     <para>
///         An expired file (<see cref="IExpiringFiles" />) is deleted from the store and then from its table. A file
///         that no module claims (<see cref="IFileOwner" />) and that is older than <see cref="OrphanAge" /> is only
///         written to the log: deleting it would lose the files of a module left out of the check.
///     </para>
/// </remarks>
public sealed class FileSweep(
    IFileStore store, IServiceScopeFactory scopes, TimeProvider clock, IOptions<JobOptions> options, ILogger<FileSweep> logger)
    : BackgroundService
{
    /// <summary>
    ///     The age from which a file no table refers to is reported, past any upload still being saved.
    /// </summary>
    public static readonly TimeSpan OrphanAge = TimeSpan.FromDays(1);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await SweepAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                return;
            }
            catch (Exception e)
            {
                logger.LogError("The file store could not be checked: {Error}.", e.GetType().Name);
            }

            try
            {
                await Task.Delay(options.Value.SweepInterval, clock, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                return;
            }
        }
    }

    /// <summary>
    ///     Checks the whole store once and returns the keys of the files deleted and of those no table refers to.
    /// </summary>
    public async Task<(IReadOnlyList<string> Deleted, IReadOnlyList<string> Orphans)> SweepAsync(CancellationToken ct)
    {
        List<(Guid CondoId, Guid FileId, DateTimeOffset SavedAt)> files = [];
        await foreach (var stored in store.ListAsync(ct))
            if (stored.Parts() is { } parts) files.Add((parts.CondoId, parts.FileId, stored.SavedAt));

        List<string> deleted = [], orphans = [];
        foreach (var condo in files.GroupBy(f => f.CondoId))
        {
            try
            {
                var (gone, unclaimed) = await SweepCondoAsync(condo.Key, [.. condo.Select(f => (f.FileId, f.SavedAt))], ct);
                deleted.AddRange(gone.Select(id => FileRules.StorageKey(condo.Key, id)));
                orphans.AddRange(unclaimed.Select(id => FileRules.StorageKey(condo.Key, id)));
            }
            catch (Exception e) when (e is not OperationCanceledException || !ct.IsCancellationRequested)
            {
                // One condo that cannot be checked today does not keep the others waiting until tomorrow.
                logger.LogError("The files of condo {Condo} could not be checked: {Error}.", condo.Key, e.GetType().Name);
            }
        }

        return (deleted, orphans);
    }

    private async Task<(IReadOnlyCollection<Guid> Deleted, IReadOnlyList<Guid> Orphans)> SweepCondoAsync(Guid condoId, IReadOnlyList<(Guid Id, DateTimeOffset SavedAt)> files, CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);

        HashSet<Guid> deleted = [];
        foreach (var expiring in scope.ServiceProvider.GetServices<IExpiringFiles>())
        {
            var expired = await expiring.ExpiredAsync(ct);
            foreach (var id in expired) await store.DeleteAsync(FileRules.StorageKey(condoId, id), ct);
            await expiring.ForgetAsync(expired, ct);
            deleted.UnionWith(expired);
        }

        if (deleted.Count > 0) logger.LogInformation("Deleted {Count} expired files of condo {Condo}.", deleted.Count, condoId);

        var limit = clock.GetUtcNow() - OrphanAge;
        List<Guid> old = [.. files.Where(f => f.SavedAt < limit && !deleted.Contains(f.Id)).Select(f => f.Id)];
        if (old.Count == 0) return (deleted, []);

        HashSet<Guid> kept = [];
        foreach (var owner in scope.ServiceProvider.GetServices<IFileOwner>()) kept.UnionWith(await owner.KeepsAsync(old, ct));
        var orphans = old.Where(id => !kept.Contains(id)).ToList();
        if (orphans.Count > 0)
            logger.LogWarning("{Count} stored files of condo {Condo} belong to no table: {Files}.", orphans.Count, condoId, string.Join(", ", orphans.Select(id => id.ToString("N"))));
        return (deleted, orphans);
    }
}
