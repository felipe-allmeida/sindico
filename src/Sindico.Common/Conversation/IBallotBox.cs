using Sindico.Common.Results;

namespace Sindico.Common.Conversation;

/// <summary>
///     Represents one of the answers a poll offers.
/// </summary>
public sealed record BallotOption(Guid Id, string Text);

/// <summary>
///     Represents an open poll a person can vote in, as a channel other than the site shows it.
/// </summary>
/// <param name="EndsAt">When the poll closes by itself.</param>
/// <param name="Options">The options, in the order the team wrote them.</param>
/// <param name="MyOptionId">The option the person chose, or <see langword="null" /> when they did not choose one.</param>
public sealed record Ballot(Guid Id, string Question, string Explanation, DateTimeOffset EndsAt, IReadOnlyList<BallotOption> Options, Guid? MyOptionId);

/// <summary>
///     Represents an open poll as it is announced to the people who can vote in it.
/// </summary>
/// <param name="EndsAt">When the poll closes by itself.</param>
/// <param name="Voters">The people who can vote in it now.</param>
public sealed record BallotCall(string Question, string Explanation, DateTimeOffset EndsAt, IReadOnlySet<Guid> Voters);

/// <summary>
///     Reads the open polls of the condo of the current request and records votes, for channels other than the site.
/// </summary>
/// <remarks>
///     Declared here and implemented by the building module. A vote follows the same rules as on the site: it is
///     secret, it counts for every unit of the person or for the person, as the poll counts, and it can be changed
///     until the poll closes.
/// </remarks>
public interface IBallotBox
{
    /// <summary>
    ///     Returns the open polls the person can vote in, the one that closes first at the top.
    /// </summary>
    Task<IReadOnlyList<Ballot>> OpenAsync(Guid userId, CancellationToken ct);

    /// <summary>
    ///     Returns a poll while it is open, whether or not the person can vote in it, or <see langword="null" />.
    /// </summary>
    Task<Ballot?> FindAsync(Guid userId, Guid pollId, CancellationToken ct);

    /// <summary>
    ///     Returns a poll with everybody who can vote in it, or <see langword="null" /> when it is not open.
    /// </summary>
    Task<BallotCall?> CallAsync(Guid pollId, CancellationToken ct);

    /// <summary>
    ///     Records the vote of the person, replacing the previous one, or returns why it is refused.
    /// </summary>
    Task<Error?> VoteAsync(Guid userId, Guid pollId, Guid optionId, CancellationToken ct);
}
