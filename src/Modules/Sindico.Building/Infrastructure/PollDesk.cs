using Sindico.Building.Domain;
using Sindico.Common.Results;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Infrastructure;

/// <summary>
///     Represents a poll as one person can see it now.
/// </summary>
/// <param name="Voted">How many units or people voted.</param>
/// <param name="Voters">How many units or people can vote, the ones that voted included.</param>
/// <param name="Result">The count that can be shown now, or <see langword="null" />.</param>
/// <param name="Mine">The votes the reader can give.</param>
public sealed record PollView(
    Poll Poll, int Voted, int Voters, PollResult? Result, IReadOnlyList<MyVote> Mine);

/// <summary>
///     Represents a vote the reader can give: for one of their units, or their own.
/// </summary>
/// <param name="OptionId">The option, only when the reader is who chose it: people of the same unit do not see each other's vote.</param>
public sealed record MyVote(Guid VoterId, bool Voted, Guid? OptionId);

/// <summary>
///     Represents who voted and who did not, as units or people, without what anybody chose.
/// </summary>
/// <param name="UnitsWithoutVoter">The units nobody can vote for yet.</param>
public sealed record PollTurnout(IReadOnlyList<Guid> Voted, IReadOnlyList<Guid> Missing, IReadOnlyList<Guid> UnitsWithoutVoter);

/// <summary>
///     Reads polls and records votes, for the site and for the conversation alike.
/// </summary>
/// <remarks>
///     Changes to the same poll are saved one after the other, holding the row of the poll, so that the published
///     count moves five people at a time even when many answer at once.
/// </remarks>
public sealed class PollDesk(AppDbContext db, IUnitDirectory units, TimeProvider clock)
{
    public async Task<IReadOnlyList<PollView>> ListAsync(Guid reader, CancellationToken ct)
    {
        var polls = await db.Set<Poll>().AsNoTracking().OrderByDescending(p => p.OpenedAt).ThenByDescending(p => p.Id).ToListAsync(ct);
        return await ViewAsync(polls, reader, ct);
    }

    public async Task<PollView> ViewAsync(Poll poll, Guid reader, CancellationToken ct) => (await ViewAsync([poll], reader, ct))[0];

    /// <summary>
    ///     Records the vote of a person: for every unit they answer for, or their own, as the poll counts.
    /// </summary>
    /// <returns>The poll, or why the vote is refused.</returns>
    public async Task<Result<Poll>> VoteAsync(Guid pollId, Guid userId, Guid optionId, CancellationToken ct)
    {
        var all = await units.AllAsync(ct);
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var poll = await HoldAsync(pollId, ct);
        if (poll is null) return BuildingErrors.PollNotFound;

        var now = clock.GetUtcNow();
        if (!poll.IsOpen(now)) return BuildingErrors.PollClosed;
        var voters = PollRoll.Of(poll.Counting, poll.OwnersOnly, all).VotersOf(userId);
        if (voters.Count == 0)
            return poll.OwnersOnly && PollRoll.Of(poll.Counting, false, all).VotersOf(userId).Count > 0
                ? BuildingErrors.PollOwnersOnly
                : BuildingErrors.PollCannotVote;

        var votes = await db.Set<PollVote>().Where(v => v.PollId == pollId).ToListAsync(ct);
        foreach (var voter in voters)
        {
            var previous = votes.FirstOrDefault(v => v.VoterId == voter.Id);
            var vote = poll.Vote(previous, optionId, voter, userId, now);
            if (!vote.IsSuccess) return vote.Error!;
            if (previous is not null) continue;
            votes.Add(vote.Value!);
            db.Add(vote.Value!);
        }

        poll.PublishPartial(votes);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return poll;
    }

    /// <summary>
    ///     Changes a poll while no vote is being recorded.
    /// </summary>
    /// <param name="pollId">The poll.</param>
    /// <param name="change">The change, which returns why it is refused, or <see langword="null" />.</param>
    /// <param name="ct">The cancellation token.</param>
    /// <returns>The poll, or why the change is refused.</returns>
    public async Task<Result<Poll>> ChangeAsync(Guid pollId, Func<Poll, DateTimeOffset, Error?> change, CancellationToken ct)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var poll = await HoldAsync(pollId, ct);
        if (poll is null) return BuildingErrors.PollNotFound;
        if (change(poll, clock.GetUtcNow()) is { } error) return error;
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return poll;
    }

    /// <summary>
    ///     Reads a poll and holds its row until the transaction ends.
    /// </summary>
    /// <remarks>
    ///     The row is held by a command of its own. A command that waits for the row can read the other tables as
    ///     they were before the wait, and the options keep the last published count.
    /// </remarks>
    private async Task<Poll?> HoldAsync(Guid pollId, CancellationToken ct)
    {
        await db.Database.ExecuteSqlAsync(
            $"SELECT id FROM polls WITH (UPDLOCK, ROWLOCK) WHERE id = {pollId} AND condo_id = {db.CurrentCondoId}", ct);
        return await db.Set<Poll>().FirstOrDefaultAsync(p => p.Id == pollId, ct);
    }

    /// <summary>
    ///     Returns a poll and the people who can vote in it, or <see langword="null" /> when it is not open.
    /// </summary>
    public async Task<(Poll Poll, IReadOnlySet<Guid> Voters)?> VotersAsync(Guid pollId, CancellationToken ct)
    {
        var poll = await db.Set<Poll>().AsNoTracking().FirstOrDefaultAsync(p => p.Id == pollId, ct);
        if (poll is null || !poll.IsOpen(clock.GetUtcNow())) return null;
        var roll = PollRoll.Of(poll.Counting, poll.OwnersOnly, await units.AllAsync(ct));
        return (poll, roll.Voters.SelectMany(v => v.People).ToHashSet());
    }

    public async Task<PollTurnout> TurnoutAsync(Poll poll, CancellationToken ct)
    {
        var roll = PollRoll.Of(poll.Counting, poll.OwnersOnly, await units.AllAsync(ct));
        // In the order of the identifiers, which says nothing about who answered first.
        var voted = await db.Set<PollVote>().Where(v => v.PollId == poll.Id).OrderBy(v => v.VoterId).Select(v => v.VoterId).ToListAsync(ct);
        return new PollTurnout(voted, [.. roll.Voters.Select(v => v.Id).Except(voted)], roll.UnitsWithoutVoter);
    }

    private async Task<IReadOnlyList<PollView>> ViewAsync(IReadOnlyList<Poll> polls, Guid reader, CancellationToken ct)
    {
        if (polls.Count == 0) return [];
        var all = await units.AllAsync(ct);
        var ids = polls.Select(p => p.Id).ToList();
        var votes = (await db.Set<PollVote>().AsNoTracking().Where(v => ids.Contains(v.PollId)).ToListAsync(ct)).ToLookup(v => v.PollId);
        var now = clock.GetUtcNow();

        return [.. polls.Select(poll =>
        {
            var given = votes[poll.Id].ToDictionary(v => v.VoterId);
            var roll = PollRoll.Of(poll.Counting, poll.OwnersOnly, all);
            return new PollView(
                poll, given.Count, roll.Voters.Select(v => v.Id).Union(given.Keys).Count(), PollResult.Of(poll, given.Values, now),
                [.. roll.VotersOf(reader).Select(v => given.TryGetValue(v.Id, out var vote)
                    ? new MyVote(v.Id, true, vote.UserId == reader ? vote.OptionId : null)
                    : new MyVote(v.Id, false, null))]);
        })];
    }
}
