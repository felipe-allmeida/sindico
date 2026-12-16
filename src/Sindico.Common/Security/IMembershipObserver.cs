namespace Sindico.Common.Security;

/// <summary>
///     Reacts when a person leaves the condo of the current request or starts signing in with another e-mail.
/// </summary>
/// <remarks>
///     Declared here and implemented by every module that keeps something of the person: the units module takes the
///     person out of the units. The identity module calls every registered observer before it saves, so what they
///     change is saved in the same database operation as the departure or the new e-mail, and recorded in the change
///     log with it. An observer changes only the database context; it does not save.
/// </remarks>
public interface IMembershipObserver
{
    /// <summary>
    ///     Ends what the module keeps of a person who is leaving the condo of the current request.
    /// </summary>
    /// <param name="userId">The person who is leaving.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>A task that represents the asynchronous operation.</returns>
    Task LeavingAsync(Guid userId, CancellationToken ct) => Task.CompletedTask;

    /// <summary>
    ///     Ends what the module keeps of a person that is tied to the e-mail they signed in with until now.
    /// </summary>
    /// <param name="userId">The person whose e-mail changes.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>A task that represents the asynchronous operation.</returns>
    Task EmailChangingAsync(Guid userId, CancellationToken ct) => Task.CompletedTask;
}
