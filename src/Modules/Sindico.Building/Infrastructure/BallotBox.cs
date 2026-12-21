using Sindico.Common.Conversation;
using Sindico.Common.Results;

namespace Sindico.Building.Infrastructure;

/// <summary>
///     Reads the open polls a person can vote in and records their votes, through the same desk the site uses.
/// </summary>
public sealed class BallotBox(PollDesk desk, TimeProvider clock) : IBallotBox
{
    public async Task<IReadOnlyList<Ballot>> OpenAsync(Guid userId, CancellationToken ct) =>
        [.. (await OpenViewsAsync(userId, ct)).Where(v => v.Mine.Count > 0).OrderBy(v => v.Poll.EndsAt).ThenBy(v => v.Poll.Id).Select(BallotOf)];

    public async Task<Ballot?> FindAsync(Guid userId, Guid pollId, CancellationToken ct) =>
        (await OpenViewsAsync(userId, ct)).Where(v => v.Poll.Id == pollId).Select(BallotOf).FirstOrDefault();

    public async Task<BallotCall?> CallAsync(Guid pollId, CancellationToken ct) =>
        await desk.VotersAsync(pollId, ct) is var (poll, voters) ? new BallotCall(poll.Question, poll.Explanation, poll.EndsAt, voters) : null;

    public async Task<Error?> VoteAsync(Guid userId, Guid pollId, Guid optionId, CancellationToken ct)
    {
        var voted = await desk.VoteAsync(pollId, userId, optionId, ct);
        return voted.IsSuccess ? null : voted.Error;
    }

    private async Task<IEnumerable<PollView>> OpenViewsAsync(Guid userId, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        return (await desk.ListAsync(userId, ct)).Where(v => v.Poll.IsOpen(now));
    }

    private static Ballot BallotOf(PollView view) => new(
        view.Poll.Id, view.Poll.Question, view.Poll.Explanation, view.Poll.EndsAt, [.. view.Poll.Options.Select(o => new BallotOption(o.Id, o.Text))],
        view.Mine.Select(m => m.OptionId).FirstOrDefault(o => o is not null));
}
