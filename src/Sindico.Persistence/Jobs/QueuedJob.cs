using Sindico.Common.Tenancy;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sindico.Persistence.Jobs;

/// <summary>
///     Represents a job of a condo waiting to be done in the background, or already done.
/// </summary>
/// <remarks>
///     <para>
///         A runner claims the job for a while (<see cref="LockedUntil" />) before doing it, so two runners never do
///         it at the same time; a runner that stops without finishing lets the claim expire and the job is taken
///         again. <see cref="Attempts" /> is the concurrency token: of two runners that read the same job, only the
///         first one to save its claim keeps it.
///     </para>
///     <para>
///         A failed attempt waits longer each time (<see cref="WaitAfter" />). After <see cref="MaxAttempts" /> the
///         job is given up and stays in the table with the kind of the last error.
///     </para>
/// </remarks>
public sealed class QueuedJob : ITenantOwned
{
    /// <summary>
    ///     The number of attempts after which a job is given up.
    /// </summary>
    public const int MaxAttempts = 8;

    public const int KindMaxLength = 50;
    public const int ErrorMaxLength = 200;

    /// <summary>
    ///     The wait after the first failed attempt. Each further failure doubles it.
    /// </summary>
    public static readonly TimeSpan FirstWait = TimeSpan.FromSeconds(30);

    /// <summary>
    ///     The longest wait between two attempts.
    /// </summary>
    public static readonly TimeSpan LongestWait = TimeSpan.FromHours(1);

    private QueuedJob() { }

    /// <summary>
    ///     Creates a job to be tried from now, or from <paramref name="notBefore" /> when it is later.
    /// </summary>
    public QueuedJob(string kind, string payload, DateTimeOffset now, DateTimeOffset? notBefore = null)
    {
        Id = Guid.CreateVersion7();
        (Kind, Payload, CreatedAt, NextAttemptAt) = (kind, payload, now, notBefore > now ? notBefore.Value : now);
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public string Kind { get; private set; } = "";

    /// <summary>
    ///     Gets the job itself, as JSON.
    /// </summary>
    public string Payload { get; private set; } = "";

    public DateTimeOffset CreatedAt { get; private set; }

    /// <summary>
    ///     Gets the moment from which the job may be tried.
    /// </summary>
    public DateTimeOffset NextAttemptAt { get; private set; }

    /// <summary>
    ///     Gets how many times a runner claimed the job.
    /// </summary>
    public int Attempts { get; private set; }

    /// <summary>
    ///     Gets until when the runner that claimed the job holds it, or <see langword="null" /> when nobody does.
    /// </summary>
    public DateTimeOffset? LockedUntil { get; private set; }

    public DateTimeOffset? DoneAt { get; private set; }
    public DateTimeOffset? GaveUpAt { get; private set; }

    /// <summary>
    ///     Gets the kind of the last error, never its message, which may carry personal data.
    /// </summary>
    public string? LastError { get; private set; }

    /// <summary>
    ///     Returns the wait after a number of failed attempts: <see cref="FirstWait" />, doubled at each further
    ///     failure, up to <see cref="LongestWait" />.
    /// </summary>
    public static TimeSpan WaitAfter(int attempts)
    {
        if (attempts <= 0) return TimeSpan.Zero;
        var wait = FirstWait * Math.Pow(2, Math.Min(attempts - 1, 20));
        return wait < LongestWait ? wait : LongestWait;
    }

    /// <summary>
    ///     Determines whether a runner may claim the job now.
    /// </summary>
    public bool IsDue(DateTimeOffset now) =>
        DoneAt is null && GaveUpAt is null && NextAttemptAt <= now && (LockedUntil is null || LockedUntil <= now);

    /// <summary>
    ///     Determines whether the job used all its attempts, the last ones stopped before they could fail.
    /// </summary>
    public bool IsExhausted => Attempts >= MaxAttempts;

    public void Claim(DateTimeOffset now, TimeSpan lease)
    {
        Attempts++;
        LockedUntil = now + lease;
    }

    public void Succeed(DateTimeOffset now)
    {
        DoneAt = now;
        LockedUntil = null;
    }

    /// <summary>
    ///     Records a failed attempt: the job waits for the next one, or is given up after the last.
    /// </summary>
    public void Fail(DateTimeOffset now, string error)
    {
        LockedUntil = null;
        LastError = error.Length <= ErrorMaxLength ? error : error[..ErrorMaxLength];
        if (IsExhausted) GaveUpAt = now;
        else NextAttemptAt = now + WaitAfter(Attempts);
    }

    /// <summary>
    ///     Gives the job back without counting the attempt as a failure, as when the server stops in the middle of it.
    /// </summary>
    public void Release() => LockedUntil = null;
}

/// <summary>
///     Represents a recipient a job already reached, so that trying the job again never reaches them twice.
/// </summary>
public sealed class JobDelivery : ITenantOwned
{
    public const int RecipientMaxLength = 64;

    private JobDelivery() { }

    public JobDelivery(Guid jobId, string recipient, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        (JobId, Recipient, At) = (jobId, recipient, now);
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid JobId { get; private set; }
    public string Recipient { get; private set; } = "";
    public DateTimeOffset At { get; private set; }
}

internal sealed class QueuedJobConfiguration : IEntityTypeConfiguration<QueuedJob>
{
    public void Configure(EntityTypeBuilder<QueuedJob> b)
    {
        b.ToTable("queued_jobs");
        b.Property(x => x.Kind).HasMaxLength(QueuedJob.KindMaxLength);
        b.Property(x => x.LastError).HasMaxLength(QueuedJob.ErrorMaxLength);
        b.Property(x => x.Attempts).IsConcurrencyToken();
        // The runner looks only at the jobs still to do.
        b.HasIndex(x => new { x.Kind, x.NextAttemptAt }).HasFilter("done_at IS NULL AND gave_up_at IS NULL");
    }
}

internal sealed class JobDeliveryConfiguration : IEntityTypeConfiguration<JobDelivery>
{
    public void Configure(EntityTypeBuilder<JobDelivery> b)
    {
        b.ToTable("queued_job_deliveries");
        b.Property(x => x.Recipient).HasMaxLength(JobDelivery.RecipientMaxLength);
        b.HasIndex(x => new { x.JobId, x.Recipient }).IsUnique();
        b.HasOne<QueuedJob>().WithMany().HasForeignKey(x => x.JobId).OnDelete(DeleteBehavior.Cascade);
    }
}
