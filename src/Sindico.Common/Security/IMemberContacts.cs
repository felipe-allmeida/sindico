namespace Sindico.Common.Security;

/// <summary>
///     Represents a person of the condo as the management team reaches them.
/// </summary>
/// <param name="Role">The role the person holds in the condo, by its name.</param>
public sealed record MemberContact(Guid UserId, string Name, string Email, string? Phone, string Role);

/// <summary>
///     Answers who the people of the condo of the current request are and how they are reached.
/// </summary>
/// <remarks>
///     Declared here and implemented by the identity module, so that the units module can show who is in a unit
///     without referencing it. Names and contacts are personal data: only routes that ask for
///     <see cref="Permissions.MembersRead" /> use this, and the ones that answer with a contact record the read.
/// </remarks>
public interface IMemberContacts
{
    /// <summary>
    ///     Returns the people of the condo who have no phone registered.
    /// </summary>
    Task<IReadOnlySet<Guid>> WithoutPhoneAsync(CancellationToken ct);

    /// <summary>
    ///     Returns the people of the condo whose name has a word starting with each of the given words, whatever the
    ///     capitals and the accents.
    /// </summary>
    /// <param name="words">The words typed in a search.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>The people found.</returns>
    Task<IReadOnlySet<Guid>> NamedAsync(IReadOnlyList<string> words, CancellationToken ct);

    /// <summary>
    ///     Returns the name, the contacts and the role of the given people who belong to the condo.
    /// </summary>
    /// <param name="userIds">The people, taken from records of the condo and never from the request.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>Each person found, by identifier.</returns>
    Task<IReadOnlyDictionary<Guid, MemberContact>> OfAsync(IReadOnlyCollection<Guid> userIds, CancellationToken ct);
}
