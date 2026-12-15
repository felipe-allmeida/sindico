using Sindico.Common.Security;

namespace Sindico.Building.Domain;

/// <summary>
///     Represents a unit or a person that has one vote in a poll.
/// </summary>
/// <param name="Id">The unit or the person, as the poll counts.</param>
/// <param name="Parts">The parts of the building the voter belongs to.</param>
/// <param name="People">The people who can give this vote.</param>
public sealed record PollVoter(Guid Id, IReadOnlyList<string> Parts, IReadOnlyList<Guid> People);

/// <summary>
///     Represents who can vote in a poll.
/// </summary>
/// <remarks>
///     A person votes through the units they are linked to, so who has no unit does not vote. Who only runs a unit
///     as a short-stay rental never votes, and a poll can be for owners only.
/// </remarks>
public sealed record PollRoll(IReadOnlyList<PollVoter> Voters, IReadOnlyList<Guid> UnitsWithoutVoter)
{
    public static PollRoll Of(PollCounting counting, bool ownersOnly, IReadOnlyList<UnitPeople> units)
    {
        var allowed = units.Select(u => (u.UnitId, u.Part,
            People: u.People.Where(p => !p.ShortStay && (p.IsOwner || !ownersOnly)).Select(p => p.UserId).ToList())).ToList();

        IEnumerable<PollVoter> voters = counting == PollCounting.Unit
            ? allowed.Where(u => u.People.Count > 0).Select(u => new PollVoter(u.UnitId, PartsOf([u.Part]), u.People))
            : allowed.SelectMany(u => u.People.Select(person => (person, u.Part))).GroupBy(x => x.person, x => x.Part)
                .Select(g => new PollVoter(g.Key, PartsOf(g), [g.Key]));

        return new PollRoll([.. voters], [.. allowed.Where(u => u.People.Count == 0).Select(u => u.UnitId)]);
    }

    /// <summary>
    ///     Returns the votes a person can give: one for each of their units, or their own.
    /// </summary>
    public IReadOnlyList<PollVoter> VotersOf(Guid userId) => [.. Voters.Where(v => v.People.Contains(userId))];

    private static IReadOnlyList<string> PartsOf(IEnumerable<string> parts) => [.. parts.Where(p => p.Length > 0).Distinct()];
}
