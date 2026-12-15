using System.Security.Claims;
using Sindico.Building.Domain;
using Sindico.Building.Infrastructure;
using Sindico.Common.Security;

namespace Sindico.Building.Endpoints;

public sealed record PollOptionResponse(Guid Id, string Text);

/// <param name="Partial">Whether the poll is still open, so the latest votes may not be in the count yet.</param>
/// <param name="Counts">The votes of each option, in the order of the options.</param>
public sealed record PollResultResponse(bool Partial, int Votes, IReadOnlyList<int> Counts)
{
    public static PollResultResponse From(PollResult r) => new(r.Partial, r.Votes, r.Counts);
}

/// <summary>
///     Represents a poll as the site shows it to one person.
/// </summary>
/// <param name="ClosedAt">When the poll closed, or <see langword="null" /> while it is open.</param>
/// <param name="Voted">How many units or people voted, as the poll counts.</param>
/// <param name="Result">The count, or <see langword="null" /> while fewer than five people are behind it.</param>
/// <param name="Parts">The final count of each part of the building, for the team only.</param>
public sealed record PollResponse(
    Guid Id, string Question, string Explanation, string Counting, bool OwnersOnly, DateTimeOffset OpenedAt, DateOnly LastDay,
    DateTimeOffset EndsAt, bool IsOpen, DateTimeOffset? ClosedAt, IReadOnlyList<PollOptionResponse> Options, int Voted, int Voters,
    PollResultResponse? Result, IReadOnlyList<MyVote> Mine, IReadOnlyList<PartResult> Parts)
{
    public static PollResponse From(PollView view, ClaimsPrincipal session, TimeProvider clock)
    {
        var p = view.Poll;
        var open = p.IsOpen(clock.GetUtcNow());
        return new PollResponse(
            p.Id, p.Question, p.Explanation, p.Counting.ToString(), p.OwnersOnly, p.OpenedAt, p.LastDay, p.EndsAt, open,
            open ? null : p.ClosedAt ?? p.EndsAt, [.. p.Options.Select(o => new PollOptionResponse(o.Id, o.Text))], view.Voted, view.Voters,
            view.Result is null ? null : PollResultResponse.From(view.Result), view.Mine, session.Can(Permissions.BuildingWrite) ? view.Parts : []);
    }
}
