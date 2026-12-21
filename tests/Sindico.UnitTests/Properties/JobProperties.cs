using Sindico.Persistence.Jobs;
using FsCheck.Xunit;

namespace Sindico.UnitTests.Properties;

public class JobProperties
{
    private static readonly DateTimeOffset Now = new(2026, 12, 16, 15, 0, 0, TimeSpan.Zero);

    /// <summary>
    ///     Verifies that the wait between attempts never shrinks and never passes the longest wait.
    /// </summary>
    [Property]
    public bool The_wait_grows_with_the_attempts_up_to_the_longest(byte attempts) =>
        QueuedJob.WaitAfter(attempts + 1) >= QueuedJob.WaitAfter(attempts)
        && QueuedJob.WaitAfter(attempts) <= QueuedJob.LongestWait
        && QueuedJob.WaitAfter(attempts) >= TimeSpan.Zero;

    /// <summary>
    ///     Verifies that a failed job is either waiting for a later attempt, not before the wait, or given up once it
    ///     used every attempt; and that it is never left claimed.
    /// </summary>
    [Property]
    public bool A_failed_job_waits_or_is_given_up(byte failures)
    {
        var job = new QueuedJob("test", "{}", Now);
        var at = Now;
        for (var i = 0; i <= failures % (QueuedJob.MaxAttempts + 2) && job.GaveUpAt is null; i++)
        {
            at = job.NextAttemptAt;
            job.Claim(at, TimeSpan.FromMinutes(15));
            job.Fail(at, "Boom");
        }

        return job.LockedUntil is null
            && (job.GaveUpAt is not null
                ? job.Attempts == QueuedJob.MaxAttempts && !job.IsDue(at + TimeSpan.FromDays(365))
                : job.NextAttemptAt == at + QueuedJob.WaitAfter(job.Attempts) && !job.IsDue(job.NextAttemptAt - TimeSpan.FromTicks(1)) && job.IsDue(job.NextAttemptAt));
    }
}
