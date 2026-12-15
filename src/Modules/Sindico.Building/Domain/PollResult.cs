namespace Sindico.Building.Domain;

/// <summary>
///     Represents the votes of each option of a poll, in the order of the options.
/// </summary>
/// <remarks>
///     There is no count by part of the building on purpose: next to a count already seen while the poll was open,
///     and to the list of who voted by then, it gives away the vote of one person.
/// </remarks>
/// <param name="Counts">The votes of each option.</param>
/// <param name="Partial">Whether the poll was still open, so the count may leave out the latest votes.</param>
public sealed record PollResult(IReadOnlyList<int> Counts, bool Partial)
{
    public int Votes => Counts.Sum();

    /// <summary>
    ///     Returns the count that can be shown now, or <see langword="null" /> when fewer than five people are behind it.
    /// </summary>
    public static PollResult? Of(Poll poll, IReadOnlyCollection<PollVote> votes, DateTimeOffset now)
    {
        if (poll.IsOpen(now)) return poll.PartialPeople == 0 ? null : new PollResult([.. poll.Options.Select(o => o.PartialVotes)], true);
        return PeopleOf(votes) < Poll.MinPeople
            ? null
            : new PollResult([.. poll.Options.Select(o => votes.Count(v => v.OptionId == o.Id))], false);
    }

    internal static int PeopleOf(IEnumerable<PollVote> votes) => votes.Select(v => v.UserId).Distinct().Count();
}
