namespace Sindico.Common.Security;

/// <summary>
///     Answers whether a user belongs to the condo of the current request.
/// </summary>
/// <remarks>
///     Declared here and implemented by the identity module, so that other modules can check a user identifier
///     without referencing it.
/// </remarks>
public interface IMemberDirectory
{
    Task<bool> IsMemberAsync(Guid userId, CancellationToken ct);

    /// <summary>
    ///     Returns the names of the given people, whether or not they still belong to the condo.
    /// </summary>
    /// <param name="userIds">The people, taken from records of the condo and never from the request.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>The name of each person found.</returns>
    /// <remarks>
    ///     A person keeps one account in every condo, so the audit still names who left the building. Names are personal
    ///     data: only what the manager or the team reads uses this, never what a resident reads.
    /// </remarks>
    Task<IReadOnlyDictionary<Guid, string>> NamesAsync(IReadOnlyCollection<Guid> userIds, CancellationToken ct);

    /// <summary>
    ///     Returns the role each of the given people holds in the condo now, by its name.
    /// </summary>
    /// <param name="userIds">The people, taken from records of the condo and never from the request.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>The role of each person who still belongs to the condo.</returns>
    Task<IReadOnlyDictionary<Guid, string>> RolesAsync(IReadOnlyCollection<Guid> userIds, CancellationToken ct);
}
