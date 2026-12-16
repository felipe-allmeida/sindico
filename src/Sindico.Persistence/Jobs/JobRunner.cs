using System.Globalization;
using Sindico.Common.Tenancy;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Sindico.Persistence.Jobs;

/// <summary>
///     Does the queued jobs of every condo, in the background.
/// </summary>
/// <remarks>
///     <para>
///         Each kind of job has its own line, so a long reading of a document never holds a notice. A line looks at
///         the table when it starts, which takes back what was left pending when the server stopped, when a job is
///         saved in the same process, and every <see cref="JobOptions.PollInterval" />.
///     </para>
///     <para>
///         Finding the jobs due is the one read without a condo: it reads only the identifier and the condo of each
///         job. Every job is then claimed and done in a scope set to its own condo.
///     </para>
/// </remarks>
public sealed class JobRunner(
    IEnumerable<JobKind> kinds, IServiceScopeFactory scopes, JobSignal signal, TimeProvider clock, IOptions<JobOptions> options,
    ILogger<JobRunner> logger) : BackgroundService
{
    /// <summary>
    ///     The culture of what the jobs send, the same every request of the site is answered in.
    /// </summary>
    public static readonly CultureInfo Culture = CultureInfo.GetCultureInfo("pt-BR");

    private readonly JobOptions _options = options.Value;
    private readonly IReadOnlyList<JobKind> _kinds = [.. kinds];

    protected override Task ExecuteAsync(CancellationToken stoppingToken) =>
        Task.WhenAll(_kinds.Select(kind => Task.Run(() => LineAsync(kind, stoppingToken), CancellationToken.None)));

    private async Task LineAsync(JobKind kind, CancellationToken stop)
    {
        (CultureInfo.CurrentCulture, CultureInfo.CurrentUICulture) = (Culture, Culture);
        while (!stop.IsCancellationRequested)
        {
            var woken = signal.Next;
            var done = 0;
            try
            {
                done = await RunDueAsync(kind.Name, stop);
            }
            catch (OperationCanceledException) when (stop.IsCancellationRequested)
            {
                return;
            }
            catch (Exception e)
            {
                logger.LogError("The jobs of kind {Kind} could not be read: {Error}.", kind.Name, e.GetType().Name);
            }

            if (done > 0) continue;
            using var wait = CancellationTokenSource.CreateLinkedTokenSource(stop);
            await Task.WhenAny(woken, Task.Delay(_options.PollInterval, clock, wait.Token));
            await wait.CancelAsync();
        }
    }

    /// <summary>
    ///     Does the jobs of a kind that are due now and returns how many were tried.
    /// </summary>
    public async Task<int> RunDueAsync(string kindName, CancellationToken ct)
    {
        var kind = _kinds.Single(k => k.Name == kindName);
        var now = clock.GetUtcNow();
        List<(Guid Id, Guid CondoId)> due;
        await using (var scope = scopes.CreateAsyncScope())
        {
            due = [.. (await scope.ServiceProvider.GetRequiredService<AppDbContext>().Set<QueuedJob>().IgnoreQueryFilters().AsNoTracking()
                    .Where(j => j.Kind == kind.Name && j.DoneAt == null && j.GaveUpAt == null && j.NextAttemptAt <= now
                        && (j.LockedUntil == null || j.LockedUntil <= now))
                    .OrderBy(j => j.NextAttemptAt).Take(_options.Batch)
                    .Select(j => new { j.Id, j.CondoId }).ToListAsync(ct))
                .Select(j => (j.Id, j.CondoId))];
        }

        var tried = 0;
        foreach (var (id, condoId) in due)
            if (await RunAsync(kind, id, condoId, ct)) tried++;
        return tried;
    }

    private async Task<bool> RunAsync(JobKind kind, Guid id, Guid condoId, CancellationToken ct)
    {
        await using var control = scopes.CreateAsyncScope();
        control.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        var db = control.ServiceProvider.GetRequiredService<AppDbContext>();
        var job = await db.Set<QueuedJob>().FirstOrDefaultAsync(j => j.Id == id, ct);
        var now = clock.GetUtcNow();
        if (job is null || !job.IsDue(now)) return false;

        if (job.IsExhausted)
        {
            // Its last attempts were cut short, by servers that stopped in the middle of it.
            job.Fail(now, "Interrupted");
            await SaveAsync(db, CancellationToken.None);
            logger.LogError("A job of kind {Kind} was given up after {Attempts} attempts.", kind.Name, job.Attempts);
            return false;
        }

        job.Claim(now, _options.Lease);
        if (!await SaveAsync(db, ct)) return false;

        try
        {
            await using var work = scopes.CreateAsyncScope();
            work.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
            work.ServiceProvider.GetRequiredService<JobScope>().JobId = id;
            await kind.Run(work.ServiceProvider, job.Payload, ct);
            job.Succeed(clock.GetUtcNow());
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            // The server is stopping: the job is taken again when a runner starts, without waiting as after a failure.
            // The attempt still counts, so a job that keeps stopping the server is given up in the end.
            job.Release();
            await SaveAsync(db, CancellationToken.None);
            throw;
        }
        catch (Exception e)
        {
            job.Fail(clock.GetUtcNow(), e.GetType().Name);
            if (job.GaveUpAt is null)
                logger.LogWarning("A job of kind {Kind} failed with {Error} and is tried again at {At}.", kind.Name, e.GetType().Name, job.NextAttemptAt);
            else
                logger.LogError("A job of kind {Kind} was given up after {Attempts} attempts: {Error}.", kind.Name, job.Attempts, e.GetType().Name);
        }

        await SaveAsync(db, CancellationToken.None);
        return true;
    }

    /// <summary>
    ///     Saves the job and returns whether it was still the version this runner read.
    /// </summary>
    private static async Task<bool> SaveAsync(AppDbContext db, CancellationToken ct)
    {
        try
        {
            await db.SaveChangesAsync(ct);
            return true;
        }
        catch (DbUpdateConcurrencyException)
        {
            // Another runner claimed the job meanwhile.
            return false;
        }
    }
}
