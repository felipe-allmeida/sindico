using System.Text.Json;
using Sindico.Common.Jobs;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.Persistence.Jobs;

/// <summary>
///     Adds jobs to the changes of the current request, to be written by its next save.
/// </summary>
/// <remarks>
///     Once the save succeeds, the runner of the same process is woken up, so a job is done right away where the API
///     runs the jobs. A separate Worker finds it at its next look at the table.
/// </remarks>
public sealed class JobQueue(AppDbContext db, TimeProvider clock, JobSignal signal) : IJobQueue
{
    private bool _watching;

    public void Enqueue<TJob>(TJob job, DateTimeOffset? notBefore = null) where TJob : class, IJob
    {
        db.Add(new QueuedJob(TJob.Kind, JsonSerializer.Serialize(job), clock.GetUtcNow(), notBefore));
        if (_watching) return;
        _watching = true;
        db.SavedChanges += (_, _) => signal.Notify();
    }
}

/// <summary>
///     Wakes up the runner of this process when a job was saved.
/// </summary>
public sealed class JobSignal
{
    private TaskCompletionSource _next = New();

    /// <summary>
    ///     Gets a task that completes at the next <see cref="Notify" />.
    /// </summary>
    public Task Next => Volatile.Read(ref _next).Task;

    public void Notify() => Interlocked.Exchange(ref _next, New()).TrySetResult();

    private static TaskCompletionSource New() => new(TaskCreationOptions.RunContinuationsAsynchronously);
}

/// <summary>
///     Holds the job that runs in the current scope.
/// </summary>
public sealed class JobScope
{
    public Guid? JobId { get; set; }
}

/// <summary>
///     Records the recipients of the job of the current scope in <see cref="JobDelivery" />.
/// </summary>
public sealed class SendOnce(AppDbContext db, JobScope scope, TimeProvider clock) : ISendOnce
{
    public Task<bool> FirstTimeAsync(string recipient, CancellationToken ct) => RecordAsync(recipient, anyJob: false, ct);

    public Task<bool> FirstTimeOfAnyJobAsync(string recipient, CancellationToken ct) => RecordAsync(recipient, anyJob: true, ct);

    private async Task<bool> RecordAsync(string recipient, bool anyJob, CancellationToken ct)
    {
        var jobId = scope.JobId ?? throw new InvalidOperationException("No job runs in this scope.");
        if (await db.Set<JobDelivery>().AnyAsync(d => (anyJob || d.JobId == jobId) && d.Recipient == recipient, ct)) return false;

        var delivery = new JobDelivery(jobId, recipient, clock.GetUtcNow());
        db.Add(delivery);
        try
        {
            await db.SaveChangesAsync(ct);
            return true;
        }
        catch (DbUpdateException e) when (e.IsUniqueViolation())
        {
            // Another runner reached the same recipient at the same moment.
            db.Entry(delivery).State = EntityState.Detached;
            return false;
        }
    }
}

/// <summary>
///     Represents a kind of job the runner knows how to do.
/// </summary>
/// <param name="Name">The <see cref="IJob.Kind" /> of the job.</param>
/// <param name="Run">Reads the job from its JSON and hands it to its handler, in the given scope.</param>
public sealed record JobKind(string Name, Func<IServiceProvider, string, CancellationToken, Task> Run);

/// <summary>
///     Configures the background jobs.
/// </summary>
public sealed class JobOptions
{
    /// <summary>
    ///     Gets or sets whether the API also runs the jobs, as where no separate Worker runs. The Worker always does.
    /// </summary>
    /// <remarks>
    ///     Both may run at the same time: a job is claimed by one runner only.
    /// </remarks>
    public bool RunInApi { get; set; } = true;

    /// <summary>
    ///     Gets or sets how often an idle runner looks at the table, for jobs queued by another process.
    /// </summary>
    public TimeSpan PollInterval { get; set; } = TimeSpan.FromSeconds(5);

    /// <summary>
    ///     Gets or sets for how long a runner holds a job it claimed before another runner may take it.
    /// </summary>
    public TimeSpan Lease { get; set; } = TimeSpan.FromMinutes(15);

    /// <summary>
    ///     Gets or sets how many jobs of a kind are read at each look at the table.
    /// </summary>
    public int Batch { get; set; } = 20;

    /// <summary>
    ///     Gets or sets how often the file store is checked for abandoned files.
    /// </summary>
    public TimeSpan SweepInterval { get; set; } = TimeSpan.FromHours(24);
}

/// <summary>
///     Registers the queue of jobs and the handler of each kind of job.
/// </summary>
public static class JobRegistration
{
    /// <summary>
    ///     Registers the queue of jobs, used by the API and the Worker alike.
    /// </summary>
    public static IServiceCollection AddJobQueue(this IServiceCollection services)
    {
        services.AddSingleton<JobSignal>();
        services.AddScoped<IJobQueue, JobQueue>();
        services.AddScoped<JobScope>();
        services.AddScoped<ISendOnce, SendOnce>();
        return services;
    }

    /// <summary>
    ///     Registers the handler of a kind of job.
    /// </summary>
    public static IServiceCollection AddJob<TJob, THandler>(this IServiceCollection services)
        where TJob : class, IJob
        where THandler : class, IJobHandler<TJob>
    {
        services.AddScoped<IJobHandler<TJob>, THandler>();
        services.AddSingleton(new JobKind(TJob.Kind, (provider, payload, ct) =>
            provider.GetRequiredService<IJobHandler<TJob>>().HandleAsync(
                JsonSerializer.Deserialize<TJob>(payload) ?? throw new JsonException($"An empty job of kind {TJob.Kind}."), ct)));
        return services;
    }
}
