namespace Sindico.Common.Jobs;

/// <summary>
///     Marks a piece of work done in the background, after the action that asked for it is saved.
/// </summary>
/// <remarks>
///     A job is kept as JSON in a table of its condo until it is done, so it survives a restart of the server. Its
///     <see cref="Kind" /> names it in that table: changing it leaves the jobs already queued without a handler.
/// </remarks>
public interface IJob
{
    /// <summary>
    ///     Gets the name that tells the kind of job apart in the table of jobs.
    /// </summary>
    static abstract string Kind { get; }
}

/// <summary>
///     Queues jobs for the condo of the current request.
/// </summary>
/// <remarks>
///     <para>
///         Declared here and implemented by the persistence. <see cref="Enqueue{TJob}" /> only adds the job to the
///         changes of the request: it is written by the next save of the same database context, in the same
///         transaction as the action, or not at all. Enqueue before saving.
///     </para>
///     <para>
///         The job runs after the save, in the Worker or in the API (see <c>Jobs:RunInApi</c>), and is tried again,
///         with a growing wait, until it succeeds or runs out of attempts.
///     </para>
///     <para>
///         A job may be scheduled: it is not tried before <c>notBefore</c>. A moment already past means now.
///     </para>
/// </remarks>
public interface IJobQueue
{
    void Enqueue<TJob>(TJob job, DateTimeOffset? notBefore = null) where TJob : class, IJob;
}

/// <summary>
///     Does one kind of job.
/// </summary>
/// <remarks>
///     A handler runs in a scope of its own, with the condo of the job already set. An exception makes the job be
///     tried again later, so a handler that sends something outside the system records each recipient with
///     <see cref="ISendOnce" /> before sending to them.
/// </remarks>
public interface IJobHandler<in TJob> where TJob : class, IJob
{
    Task HandleAsync(TJob job, CancellationToken ct);
}

/// <summary>
///     Remembers to whom the current job already sent, so a job tried again never sends twice to the same recipient.
/// </summary>
/// <remarks>
///     The record is saved before the message leaves, together with every other change of the scope. A job that
///     stops between the record and the sending leaves that recipient without the message, never with two.
/// </remarks>
public interface ISendOnce
{
    /// <summary>
    ///     Records a recipient for the current job and returns whether it was the first time.
    /// </summary>
    /// <param name="recipient">What identifies the recipient, such as the identifier of the person.</param>
    /// <param name="ct">The cancellation token.</param>
    /// <returns><see langword="true" /> when the job had not reached this recipient before.</returns>
    Task<bool> FirstTimeAsync(string recipient, CancellationToken ct);

    /// <summary>
    ///     Records a recipient for the current job and returns whether no job of the condo reached it before.
    /// </summary>
    /// <param name="recipient">
    ///     What identifies both the message and the recipient, so that two jobs carrying the same message to the
    ///     same person send it once.
    /// </param>
    /// <param name="ct">The cancellation token.</param>
    /// <returns><see langword="true" /> when no job of the condo had reached this recipient before.</returns>
    Task<bool> FirstTimeOfAnyJobAsync(string recipient, CancellationToken ct);
}
