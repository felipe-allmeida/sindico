using Sindico.Building.Domain;
using Sindico.Common.Security;
using FsCheck.Xunit;

namespace Sindico.UnitTests.Properties;

public class PollProperties
{
    private static readonly DateTimeOffset Now = new(2026, 12, 15, 13, 0, 0, TimeSpan.Zero);
    private static readonly Guid[] People = [.. Enumerable.Range(0, 40).Select(_ => Guid.CreateVersion7())];
    private static readonly Guid[] Units = [.. Enumerable.Range(0, 40).Select(_ => Guid.CreateVersion7())];

    private static Poll New(PollCounting counting) =>
        Poll.Open(new PollDraft("Trocar o piso?", null, ["Sim", "Não", "Tanto faz"], counting, false, new DateOnly(2026, 12, 22)), People[0], Now).Value!;

    /// <summary>
    ///     Verifies that the published count always holds at least five people, never moves by fewer than five at a
    ///     time, and that the final count holds each voter exactly once, with their last answer.
    /// </summary>
    [Property]
    public bool The_count_never_moves_by_fewer_than_five_people(byte[] answers)
    {
        var p = New(PollCounting.Unit);
        var votes = new List<PollVote>();
        var last = new Dictionary<Guid, int>();
        var (published, shown) = (0, (IReadOnlyList<int>?)null);

        foreach (var answer in answers ?? [])
        {
            var (unit, option) = (Units[answer % 40], answer / 40 % 3);
            var previous = votes.FirstOrDefault(v => v.VoterId == unit);
            var vote = p.Vote(previous, p.Options[option].Id, new PollVoter(unit, [], []), People[answer % 23], Now).Value!;
            if (previous is null) votes.Add(vote);
            last[unit] = option;

            p.PublishPartial(votes);
            var people = votes.Select(v => v.UserId).Distinct().Count();
            var counts = PollResult.Of(p, votes, Now)?.Counts;
            var moved = !(counts ?? []).SequenceEqual(shown ?? []);
            if (moved && people - published < 5) return false;
            if (moved) (published, shown) = (people, counts);
        }

        var final = PollResult.Of(p, votes, p.EndsAt);
        return final is null
            ? votes.Select(v => v.UserId).Distinct().Count() < 5
            : final.Counts.SequenceEqual(Enumerable.Range(0, 3).Select(o => last.Values.Count(x => x == o)));
    }

    /// <summary>
    ///     Verifies that every unit either has a voter or is listed without one, that no voter appears twice, and
    ///     that a short-stay operator never votes.
    /// </summary>
    [Property]
    public bool Every_unit_is_covered_and_nobody_appears_twice(byte[] links, bool byPerson, bool ownersOnly)
    {
        var units = Units.Select((id, i) => new UnitPeople(id, i % 2 == 0 ? "Residencial" : "Comercial",
            [.. (links ?? []).Where(l => l % 40 == i).Distinct().Select(l => new UnitPerson(People[l / 7], l % 3 == 0, l % 3 == 1)).DistinctBy(x => x.UserId)])).ToList();

        var roll = PollRoll.Of(byPerson ? PollCounting.Person : PollCounting.Unit, ownersOnly, units);

        var allowed = units.Select(u => (u.UnitId, People: u.People.Where(x => !x.ShortStay && (x.IsOwner || !ownersOnly)).Select(x => x.UserId).ToList())).ToList();
        return roll.Voters.Select(v => v.Id).Distinct().Count() == roll.Voters.Count
            && roll.UnitsWithoutVoter.SequenceEqual(allowed.Where(u => u.People.Count == 0).Select(u => u.UnitId))
            && People.All(x => roll.VotersOf(x).Count == (byPerson
                ? allowed.Any(u => u.People.Contains(x)) ? 1 : 0
                : allowed.Count(u => u.People.Contains(x))));
    }
}
