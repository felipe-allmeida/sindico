using System.Collections.Concurrent;
using Sindico.Common.Jobs;
using Sindico.Common.Tenancy;
using Sindico.Persistence;
using Sindico.Persistence.Jobs;
using Sindico.UnitTests.Support;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Sindico.UnitTests.Persistence;

public class QueuedJobTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 16, 15, 0, 0, TimeSpan.Zero);

    [Theory]
    [InlineData(0, 0)]
    [InlineData(1, 30)]
    [InlineData(2, 60)]
    [InlineData(3, 120)]
    [InlineData(7, 1920)]
    [InlineData(8, 3600)]
    [InlineData(100, 3600)]
    public void The_wait_doubles_after_each_failure_up_to_an_hour(int attempts, int seconds) =>
        Assert.Equal(TimeSpan.FromSeconds(seconds), QueuedJob.WaitAfter(attempts));

    [Fact]
    public void A_new_job_is_due_at_once_and_a_claimed_one_only_after_the_lease()
    {
        var job = new QueuedJob("test", "{}", Now);
        var due = job.IsDue(Now);
        job.Claim(Now, TimeSpan.FromMinutes(15));

        Assert.True(due);
        Assert.Equal(1, job.Attempts);
        Assert.False(job.IsDue(Now + TimeSpan.FromMinutes(14)));
        Assert.True(job.IsDue(Now + TimeSpan.FromMinutes(15)));
    }

    [Fact]
    public void A_job_done_or_given_up_is_never_due_again()
    {
        var done = new QueuedJob("test", "{}", Now);
        done.Claim(Now, TimeSpan.FromMinutes(15));
        done.Succeed(Now);
        var released = new QueuedJob("test", "{}", Now);
        released.Claim(Now, TimeSpan.FromMinutes(15));
        released.Release();

        Assert.Equal((Now, (DateTimeOffset?)null), (done.DoneAt!.Value, done.LockedUntil));
        Assert.False(done.IsDue(Now + TimeSpan.FromDays(1)));
        Assert.True(released.IsDue(Now));
        Assert.Equal(1, released.Attempts);
    }

    [Fact]
    public void The_last_attempt_gives_up()
    {
        var job = new QueuedJob("test", "{}", Now);
        for (var i = 1; i < QueuedJob.MaxAttempts; i++)
        {
            job.Claim(Now, TimeSpan.FromMinutes(15));
            job.Fail(Now, "Boom");
        }

        var beforeLast = (job.GaveUpAt, job.IsExhausted);
        job.Claim(Now, TimeSpan.FromMinutes(15));
        job.Fail(Now, "Boom");

        Assert.Equal(((DateTimeOffset?)null, false), beforeLast);
        Assert.Equal((Now, true, "Boom"), (job.GaveUpAt!.Value, job.IsExhausted, job.LastError));
    }
}

public class QueuedJobErrorTests
{
    [Fact]
    public void Only_the_start_of_a_long_error_is_kept()
    {
        var now = new DateTimeOffset(2026, 12, 16, 15, 0, 0, TimeSpan.Zero);
        var job = new QueuedJob("test", "{}", now);
        job.Claim(now, TimeSpan.FromMinutes(1));

        job.Fail(now, "E" + new string('x', 500));

        Assert.Equal("E" + new string('x', QueuedJob.ErrorMaxLength - 1), job.LastError);
    }
}

/// <summary>
///     Represents a job of the tests, done by <see cref="Script" />.
/// </summary>
public sealed record Chore(string Name) : IJob
{
    public static string Kind => "chore";
}

/// <summary>
///     Decides what the handler of <see cref="Chore" /> does and keeps what it did.
/// </summary>
public sealed class Script
{
    public int FailuresLeft { get; set; }
    public ConcurrentQueue<(string Name, Guid? Condo)> Done { get; } = new();
    public ConcurrentQueue<bool> FirstTimes { get; } = new();
}

public sealed class ChoreHandler(Script script, ITenantContext tenant, ISendOnce once) : IJobHandler<Chore>
{
    public async Task HandleAsync(Chore job, CancellationToken ct)
    {
        if (script.FailuresLeft-- > 0) throw new InvalidOperationException("Boom");
        script.FirstTimes.Enqueue(await once.FirstTimeAsync("person", ct));
        script.FirstTimes.Enqueue(await once.FirstTimeAsync("person", ct));
        script.Done.Enqueue((job.Name, tenant.CondoId));
    }
}

public class JobRunnerTests
{
    private static readonly Guid CondoA = Guid.CreateVersion7();
    private static readonly Guid CondoB = Guid.CreateVersion7();

    private readonly TestDb _db = new();
    private readonly Script _script = new();
    private readonly ServiceProvider _services;

    public JobRunnerTests()
    {
        var services = new ServiceCollection();
        services.AddSingleton<TimeProvider>(_db.Clock);
        services.AddSingleton(_script);
        services.AddScoped<TenantContext>();
        services.AddScoped<ITenantContext>(sp => sp.GetRequiredService<TenantContext>());
        services.AddScoped<AppDbContext>(sp => _db.With(sp.GetRequiredService<TenantContext>()));
        services.AddJobQueue();
        services.AddJob<Chore, ChoreHandler>();
        _services = services.BuildServiceProvider();
    }

    private JobRunner Runner() => new(
        _services.GetServices<JobKind>(), _services.GetRequiredService<IServiceScopeFactory>(), _services.GetRequiredService<JobSignal>(),
        _db.Clock, Options.Create(new JobOptions()), NullLogger<JobRunner>.Instance);

    private async Task EnqueueAsync(Guid condo, string name, bool save = true)
    {
        await using var scope = _services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condo);
        scope.ServiceProvider.GetRequiredService<IJobQueue>().Enqueue(new Chore(name));
        if (save) await scope.ServiceProvider.GetRequiredService<AppDbContext>().SaveChangesAsync();
    }

    private QueuedJob Only(Guid condo) => _db.As(condo).Set<QueuedJob>().AsNoTracking().Single();

    [Fact]
    public async Task A_job_is_written_only_with_the_save_of_the_action_and_wakes_the_runner()
    {
        var woken = _services.GetRequiredService<JobSignal>().Next;
        await EnqueueAsync(CondoA, "unsaved", save: false);
        var afterUnsaved = (woken.IsCompleted, _db.As(CondoA).Set<QueuedJob>().Count());
        await EnqueueAsync(CondoA, "saved");

        Assert.Equal((false, 0), afterUnsaved);
        Assert.True(woken.IsCompleted);
        var job = Only(CondoA);
        Assert.Equal((Chore.Kind, "{\"Name\":\"saved\"}", CondoA, 0), (job.Kind, job.Payload, job.CondoId, job.Attempts));
    }

    [Fact]
    public async Task Each_job_runs_once_in_the_condo_it_belongs_to()
    {
        await EnqueueAsync(CondoA, "a");
        await EnqueueAsync(CondoB, "b");

        var first = await Runner().RunDueAsync(Chore.Kind, default);
        var second = await Runner().RunDueAsync(Chore.Kind, default);

        Assert.Equal((2, 0), (first, second));
        Assert.Equal([("a", (Guid?)CondoA), ("b", CondoB)], _script.Done.OrderBy(d => d.Name));
        Assert.All(new[] { Only(CondoA), Only(CondoB) }, j => Assert.Equal((1, (DateTimeOffset?)null), (j.Attempts, j.LockedUntil)));
        Assert.NotNull(Only(CondoA).DoneAt);
        // A recipient is reached once per job, however many times the job asks.
        Assert.Equal([true, false, true, false], _script.FirstTimes);
    }

    [Fact]
    public async Task A_failed_job_waits_longer_each_time_and_is_given_up_after_the_last_attempt()
    {
        _script.FailuresLeft = int.MaxValue;
        await EnqueueAsync(CondoA, "a");
        List<TimeSpan> waits = [];

        for (var i = 0; i < QueuedJob.MaxAttempts; i++)
        {
            Assert.Equal(1, await Runner().RunDueAsync(Chore.Kind, default));
            var job = Only(CondoA);
            if (job.GaveUpAt is not null) break;
            var wait = job.NextAttemptAt - _db.Clock.GetUtcNow();
            waits.Add(wait);
            _db.Clock.Advance(wait - TimeSpan.FromSeconds(1));
            Assert.Equal(0, await Runner().RunDueAsync(Chore.Kind, default));
            _db.Clock.Advance(TimeSpan.FromSeconds(1));
        }

        var given = Only(CondoA);
        _db.Clock.Advance(TimeSpan.FromDays(1));

        Assert.Equal(QueuedJob.MaxAttempts - 1, waits.Count);
        Assert.Equal(waits.OrderBy(w => w), waits);
        Assert.True(waits[1] > waits[0]);
        Assert.Equal((QueuedJob.MaxAttempts, "InvalidOperationException"), (given.Attempts, given.LastError));
        Assert.NotNull(given.GaveUpAt);
        Assert.Equal(0, await Runner().RunDueAsync(Chore.Kind, default));
        Assert.Empty(_script.Done);
    }

    [Fact]
    public async Task A_job_that_fails_once_succeeds_on_the_next_attempt()
    {
        _script.FailuresLeft = 1;
        await EnqueueAsync(CondoA, "a");

        await Runner().RunDueAsync(Chore.Kind, default);
        _db.Clock.Advance(QueuedJob.FirstWait);
        await Runner().RunDueAsync(Chore.Kind, default);

        Assert.Equal((2, "InvalidOperationException"), (Only(CondoA).Attempts, Only(CondoA).LastError));
        Assert.NotNull(Only(CondoA).DoneAt);
        Assert.Single(_script.Done);
    }

    [Fact]
    public async Task A_job_held_by_another_runner_waits_for_its_lease_to_end()
    {
        await EnqueueAsync(CondoA, "a");
        await using (var db = _db.As(CondoA))
        {
            db.Set<QueuedJob>().Single().Claim(_db.Clock.GetUtcNow(), TimeSpan.FromMinutes(15));
            await db.SaveChangesAsync();
        }

        var whileHeld = await Runner().RunDueAsync(Chore.Kind, default);
        _db.Clock.Advance(TimeSpan.FromMinutes(15));
        var afterLease = await Runner().RunDueAsync(Chore.Kind, default);

        Assert.Equal((0, 1), (whileHeld, afterLease));
        Assert.Equal(2, Only(CondoA).Attempts);
    }

    [Fact]
    public async Task A_job_whose_attempts_were_all_cut_short_is_given_up_without_running()
    {
        await EnqueueAsync(CondoA, "a");
        await using (var db = _db.As(CondoA))
        {
            var job = db.Set<QueuedJob>().Single();
            for (var i = 0; i < QueuedJob.MaxAttempts; i++) job.Claim(_db.Clock.GetUtcNow() - TimeSpan.FromHours(1), TimeSpan.FromMinutes(15));
            await db.SaveChangesAsync();
        }

        var tried = await Runner().RunDueAsync(Chore.Kind, default);

        Assert.Equal(0, tried);
        Assert.Equal("Interrupted", Only(CondoA).LastError);
        Assert.NotNull(Only(CondoA).GaveUpAt);
        Assert.Empty(_script.Done);
    }

    [Fact]
    public async Task The_runner_takes_back_at_start_what_was_left_pending()
    {
        await EnqueueAsync(CondoA, "left behind");
        var runner = Runner();

        await runner.StartAsync(default);
        for (var i = 0; i < 100 && _script.Done.IsEmpty; i++) await Task.Delay(20);
        await runner.StopAsync(default);

        Assert.Equal("left behind", Assert.Single(_script.Done).Name);
    }

    [Fact]
    public async Task Sending_once_needs_a_job_in_the_scope()
    {
        await using var scope = _services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(CondoA);

        await Assert.ThrowsAsync<InvalidOperationException>(() => scope.ServiceProvider.GetRequiredService<ISendOnce>().FirstTimeAsync("x", default));
    }
}
