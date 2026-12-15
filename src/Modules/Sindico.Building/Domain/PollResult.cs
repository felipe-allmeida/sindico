namespace Sindico.Building.Domain;

/// <summary>
///     Represents the votes of each option of a poll, in the order of the options.
/// </summary>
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
        return PeopleOf(votes) < Poll.MinPeople ? null : new PollResult(Count(poll, votes), false);
    }

    /// <summary>
    ///     Returns the final count of each part of the building, or nothing when it cannot be shown.
    /// </summary>
    /// <remarks>
    ///     Votes are grouped by the exact parts of the voter, since a person counted by two parts shows up as the
    ///     difference between them and the total. With fewer than five people in any of these groups the whole split
    ///     is hidden: leaving out one part would not help, because it is the total minus the others.
    /// </remarks>
    public static IReadOnlyList<PartResult> ByPart(Poll poll, IReadOnlyCollection<PollVote> votes, DateTimeOffset now)
    {
        if (poll.IsOpen(now)) return [];
        var parts = votes.SelectMany(v => v.Parts).Distinct().Order(StringComparer.Ordinal).ToList();
        if (parts.Count < 2) return [];
        if (votes.GroupBy(v => string.Join('\n', v.Parts.Order(StringComparer.Ordinal))).Any(g => PeopleOf(g) < Poll.MinPeople)) return [];
        return [.. parts.Select(part => new PartResult(part, Count(poll, [.. votes.Where(v => v.Parts.Contains(part))])))];
    }

    internal static int PeopleOf(IEnumerable<PollVote> votes) => votes.Select(v => v.UserId).Distinct().Count();

    private static IReadOnlyList<int> Count(Poll poll, IReadOnlyCollection<PollVote> votes) =>
        [.. poll.Options.Select(o => votes.Count(v => v.OptionId == o.Id))];
}

public sealed record PartResult(string Part, IReadOnlyList<int> Counts);
