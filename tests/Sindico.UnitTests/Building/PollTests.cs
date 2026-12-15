using Sindico.Building;
using Sindico.Building.Domain;
using Sindico.Common.Security;

namespace Sindico.UnitTests.Building;

public class PollTests
{
    /// <summary>
    ///     A Tuesday, 10h in Brasília.
    /// </summary>
    private static readonly DateTimeOffset Now = new(2026, 12, 15, 13, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Today = new(2026, 12, 15);
    private static readonly Guid Staff = Guid.CreateVersion7();

    private static PollDraft Draft(
        string? question = "Trocar o piso do hall?", string? explanation = null, IReadOnlyList<string?>? options = null,
        PollCounting counting = PollCounting.Unit, bool ownersOnly = false, DateOnly? lastDay = null) =>
        new(question, explanation, options ?? ["Sim", "Não"], counting, ownersOnly, lastDay ?? Today.AddDays(7));

    private static Poll New(PollCounting counting = PollCounting.Unit, bool ownersOnly = false, params string[] options) =>
        Poll.Open(Draft(options: options.Length == 0 ? null : options, counting: counting, ownersOnly: ownersOnly), Staff, Now).Value!;

    private static UnitPeople UnitOf(string part, params UnitPerson[] people) => new(Guid.CreateVersion7(), part, people);
    private static UnitPerson Owner(Guid id) => new(id, true, false);
    private static UnitPerson Tenant(Guid id) => new(id, false, false);
    private static UnitPerson Operator(Guid id) => new(id, false, true);

    /// <summary>
    ///     Votes as a number of different people, each with a unit of their own.
    /// </summary>
    private static List<PollVote> Cast(Poll poll, int option, int people, params string[] parts) =>
        [.. Enumerable.Range(0, people).Select(_ =>
            poll.Vote(null, poll.Options[option].Id, new PollVoter(Guid.CreateVersion7(), parts, []), Guid.CreateVersion7(), Now).Value!)];

    [Fact]
    public void A_poll_opens_with_its_options_in_order_and_closes_at_eight_in_the_evening_of_the_last_day()
    {
        var p = Poll.Open(Draft(" Trocar  o piso? ", " Orçamento na portaria. ", [" Sim ", "Não,  obrigado"], PollCounting.Person, true), Staff, Now).Value!;

        Assert.Equal(("Trocar o piso?", "Orçamento na portaria.", PollCounting.Person, true), (p.Question, p.Explanation, p.Counting, p.OwnersOnly));
        Assert.Equal((Staff, Now, Today.AddDays(7), (DateTimeOffset?)null), (p.OpenedByUserId, p.OpenedAt, p.LastDay, p.ClosedAt));
        Assert.Equal([(0, "Sim"), (1, "Não, obrigado")], p.Options.Select(o => (o.Position, o.Text)));
        Assert.All(p.Options, o => Assert.Equal(p.Id, o.PollId));
        Assert.Equal(new DateTimeOffset(2026, 12, 22, 23, 0, 0, TimeSpan.Zero), p.EndsAt);
        Assert.True(p.IsOpen(p.EndsAt.AddTicks(-1)));
        Assert.False(p.IsOpen(p.EndsAt));
        Assert.Equal("", Poll.Open(Draft(), Staff, Now).Value!.Explanation);
    }

    [Fact]
    public void The_texts_of_a_poll_are_checked()
    {
        Assert.Equal(BuildingErrors.PollQuestionRequired, Poll.Open(Draft(question: " "), Staff, Now).Error);
        Assert.Equal(BuildingErrors.PollQuestionRequired, Poll.Open(Draft(question: null), Staff, Now).Error);
        Assert.Equal(BuildingErrors.PollQuestionTooLong, Poll.Open(Draft(question: new string('x', 121)), Staff, Now).Error);
        Assert.Null(Poll.Open(Draft(question: new string('x', 120)), Staff, Now).Error);
        Assert.Equal(BuildingErrors.PollExplanationTooLong, Poll.Open(Draft(explanation: new string('x', 301)), Staff, Now).Error);
        Assert.Null(Poll.Open(Draft(explanation: new string('x', 300)), Staff, Now).Error);
    }

    [Fact]
    public void A_poll_has_from_two_to_ten_different_options_that_fit_a_message()
    {
        static IReadOnlyList<string?> Many(int count) => [.. Enumerable.Range(1, count).Select(i => $"Opção {i}")];

        Assert.Equal(BuildingErrors.PollOptionCount, Poll.Open(Draft(options: ["Sim"]), Staff, Now).Error);
        Assert.Equal(BuildingErrors.PollOptionCount, Poll.Open(Draft(options: Many(11)), Staff, Now).Error);
        Assert.Equal(10, Poll.Open(Draft(options: Many(10)), Staff, Now).Value!.Options.Count);
        Assert.Equal(BuildingErrors.PollOptionRequired, Poll.Open(Draft(options: ["Sim", " "]), Staff, Now).Error);
        Assert.Equal(BuildingErrors.PollOptionRequired, Poll.Open(Draft(options: ["Sim", null]), Staff, Now).Error);
        Assert.Equal(BuildingErrors.PollOptionTooLong, Poll.Open(Draft(options: ["Sim", new string('x', 25)]), Staff, Now).Error);
        Assert.Null(Poll.Open(Draft(options: ["Sim", new string('x', 24)]), Staff, Now).Error);
        Assert.Equal(BuildingErrors.PollOptionRepeated, Poll.Open(Draft(options: ["Sim", "Não", " SIM "]), Staff, Now).Error);
    }

    [Fact]
    public void The_last_day_is_from_tomorrow_to_a_year_from_now()
    {
        Assert.Equal(BuildingErrors.PollLastDayInvalid, Poll.Open(Draft(lastDay: Today), Staff, Now).Error);
        Assert.Null(Poll.Open(Draft(lastDay: Today.AddDays(1)), Staff, Now).Error);
        Assert.Null(Poll.Open(Draft(lastDay: Today.AddDays(365)), Staff, Now).Error);
        Assert.Equal(BuildingErrors.PollLastDayInvalid, Poll.Open(Draft(lastDay: Today.AddDays(366)), Staff, Now).Error);
    }

    [Fact]
    public void The_last_day_changes_only_while_the_poll_is_open()
    {
        var p = New();

        Assert.Null(p.ChangeLastDay(Today.AddDays(3), Now));
        Assert.Equal(Today.AddDays(3), p.LastDay);
        Assert.Equal(BuildingErrors.PollLastDayInvalid, p.ChangeLastDay(Today, Now));
        Assert.Equal(BuildingErrors.PollClosed, p.ChangeLastDay(Today.AddDays(9), p.EndsAt));
        Assert.Equal(Today.AddDays(3), p.LastDay);
    }

    [Fact]
    public void The_team_closes_a_poll_early_and_only_once()
    {
        var p = New();
        var overdue = New();

        Assert.Null(p.Close(Now.AddHours(1)));

        Assert.Equal(Now.AddHours(1), p.ClosedAt);
        Assert.False(p.IsOpen(Now.AddHours(1)));
        Assert.Equal(BuildingErrors.PollClosed, p.Close(Now.AddHours(2)));
        Assert.Equal(Now.AddHours(1), p.ClosedAt);
        Assert.Equal(BuildingErrors.PollClosed, overdue.Close(overdue.EndsAt));
        Assert.Null(overdue.ClosedAt);
    }

    [Fact]
    public void A_vote_is_stored_and_voting_again_replaces_it()
    {
        var p = New();
        var (ana, beto) = (Guid.CreateVersion7(), Guid.CreateVersion7());
        var unit = new PollVoter(Guid.CreateVersion7(), ["Residencial"], [ana, beto]);

        var first = p.Vote(null, p.Options[0].Id, unit, ana, Now).Value!;
        Assert.Equal((p.Id, unit.Id, p.Options[0].Id, ana, Now), (first.PollId, first.VoterId, first.OptionId, first.UserId, first.VotedAt));
        Assert.Equal(["Residencial"], first.Parts);

        var second = p.Vote(first, p.Options[1].Id, unit, beto, Now.AddHours(1)).Value!;

        Assert.Same(first, second);
        Assert.Equal((p.Options[1].Id, beto, Now.AddHours(1)), (first.OptionId, first.UserId, first.VotedAt));
    }

    [Fact]
    public void A_refused_vote_changes_nothing()
    {
        var p = New();
        var unit = new PollVoter(Guid.CreateVersion7(), [], []);
        var vote = p.Vote(null, p.Options[0].Id, unit, Staff, Now).Value!;

        Assert.Equal(BuildingErrors.PollOptionNotFound, p.Vote(vote, New().Options[0].Id, unit, Staff, Now).Error);
        Assert.Equal(BuildingErrors.PollClosed, p.Vote(vote, p.Options[1].Id, unit, Staff, p.EndsAt).Error);
        Assert.Equal(p.Options[0].Id, vote.OptionId);
    }

    [Fact]
    public void Counting_by_unit_each_unit_votes_and_a_person_votes_for_all_of_their_units()
    {
        var (ana, beto, rita) = (Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7());
        var home = UnitOf("Residencial", Owner(ana), Tenant(beto));
        var shop = UnitOf("Comercial", Owner(ana));
        var flat = UnitOf("Residencial", Operator(rita));
        var empty = UnitOf("Residencial");

        var roll = PollRoll.Of(PollCounting.Unit, false, [home, shop, flat, empty]);

        Assert.Equal([home.UnitId, shop.UnitId], roll.Voters.Select(v => v.Id));
        Assert.Equal([home.UnitId, shop.UnitId], roll.VotersOf(ana).Select(v => v.Id));
        Assert.Equal([home.UnitId], roll.VotersOf(beto).Select(v => v.Id));
        Assert.Empty(roll.VotersOf(rita));
        Assert.Equal([flat.UnitId, empty.UnitId], roll.UnitsWithoutVoter);
        Assert.Equal(["Comercial"], roll.Voters[1].Parts);
    }

    [Fact]
    public void Counting_by_person_each_one_votes_once_whatever_the_number_of_units()
    {
        var (ana, beto) = (Guid.CreateVersion7(), Guid.CreateVersion7());
        UnitPeople[] units = [UnitOf("Residencial", Owner(ana), Tenant(beto)), UnitOf("Comercial", Owner(ana)), UnitOf("Comercial", Owner(ana)), UnitOf("Comercial")];

        var roll = PollRoll.Of(PollCounting.Person, false, units);

        Assert.Equal([ana, beto], roll.Voters.Select(v => v.Id));
        Assert.Equal(ana, Assert.Single(roll.VotersOf(ana)).Id);
        Assert.Equal(["Residencial", "Comercial"], roll.Voters[0].Parts);
        Assert.Equal([units[3].UnitId], roll.UnitsWithoutVoter);
    }

    [Theory]
    [InlineData(PollCounting.Unit)]
    [InlineData(PollCounting.Person)]
    public void With_owners_only_a_person_votes_just_for_what_they_own(PollCounting counting)
    {
        var ana = Guid.CreateVersion7();
        var owned = UnitOf("Comercial", Owner(ana));
        var rented = UnitOf("Residencial", Tenant(ana));

        var roll = PollRoll.Of(counting, true, [owned, rented]);

        Assert.Equal(["Comercial"], Assert.Single(roll.VotersOf(ana)).Parts);
        Assert.Equal([rented.UnitId], roll.UnitsWithoutVoter);
    }

    [Fact]
    public void While_open_the_count_appears_after_five_people_and_moves_five_people_at_a_time()
    {
        var p = New();
        var votes = Cast(p, 0, 4);

        p.PublishPartial(votes);
        Assert.Null(PollResult.Of(p, votes, Now));

        votes.AddRange(Cast(p, 1, 1));
        p.PublishPartial(votes);
        Assert.Equal([4, 1], PollResult.Of(p, votes, Now)!.Counts);
        Assert.True(PollResult.Of(p, votes, Now)!.Partial);

        votes.AddRange(Cast(p, 1, 4));
        p.PublishPartial(votes);
        Assert.Equal([4, 1], PollResult.Of(p, votes, Now)!.Counts);

        votes.AddRange(Cast(p, 1, 1));
        p.PublishPartial(votes);
        Assert.Equal([4, 6], PollResult.Of(p, votes, Now)!.Counts);
        Assert.Equal(10, PollResult.Of(p, votes, Now)!.Votes);
    }

    [Fact]
    public void A_person_with_many_units_does_not_make_the_count_appear()
    {
        var p = New();
        var owner = Guid.CreateVersion7();
        var votes = Enumerable.Range(0, 9).Select(_ => p.Vote(null, p.Options[0].Id, new PollVoter(Guid.CreateVersion7(), [], []), owner, Now).Value!).ToList();

        p.PublishPartial(votes);
        Assert.Null(PollResult.Of(p, votes, Now));
        Assert.Null(PollResult.Of(p, votes, p.EndsAt));

        votes.AddRange(Cast(p, 1, 4));
        p.PublishPartial(votes);
        Assert.Equal([9, 4], PollResult.Of(p, votes, Now)!.Counts);
    }

    [Fact]
    public void Once_closed_every_vote_counts_and_fewer_than_five_people_show_nothing()
    {
        var p = New();
        var votes = Cast(p, 0, 5);
        p.PublishPartial(votes);
        votes.AddRange(Cast(p, 1, 2));

        var final = PollResult.Of(p, votes, p.EndsAt)!;

        Assert.Equal([5, 2], final.Counts);
        Assert.False(final.Partial);
        Assert.Null(PollResult.Of(p, votes[..4], p.EndsAt));
    }

    [Fact]
    public void The_count_by_part_appears_only_after_closing_and_when_every_part_has_five_people()
    {
        var p = New();
        List<PollVote> votes = [.. Cast(p, 0, 5, "Residencial"), .. Cast(p, 1, 5, "Comercial")];

        var parts = PollResult.ByPart(p, votes, p.EndsAt);

        Assert.Equal(["Comercial", "Residencial"], parts.Select(x => x.Part));
        Assert.Equal([0, 5], parts[0].Counts);
        Assert.Equal([5, 0], parts[1].Counts);
        Assert.Empty(PollResult.ByPart(p, votes, Now));
        Assert.Empty(PollResult.ByPart(p, [.. votes, .. Cast(p, 1, 4, "Estacionamento")], p.EndsAt));
        Assert.Empty(PollResult.ByPart(p, Cast(p, 0, 9, "Residencial"), p.EndsAt));
        Assert.Empty(PollResult.ByPart(p, [], p.EndsAt));
    }

    [Fact]
    public void A_person_of_two_parts_counts_in_both_and_hides_the_split_when_alone_in_the_difference()
    {
        var p = New(PollCounting.Person);
        var both = Cast(p, 0, 1, "Residencial", "Comercial");
        List<PollVote> votes = [.. both, .. Cast(p, 0, 5, "Residencial"), .. Cast(p, 1, 5, "Comercial")];

        Assert.Empty(PollResult.ByPart(p, votes, p.EndsAt));

        votes.AddRange(Cast(p, 1, 4, "Residencial", "Comercial"));
        var parts = PollResult.ByPart(p, votes, p.EndsAt);
        Assert.Equal([1, 9], parts[0].Counts);
        Assert.Equal([6, 4], parts[1].Counts);
    }
}
