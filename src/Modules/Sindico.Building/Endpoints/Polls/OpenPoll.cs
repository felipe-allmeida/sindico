using System.Security.Claims;
using Sindico.Building.Domain;
using Sindico.Building.Infrastructure;
using Sindico.Common.Conversation;
using Sindico.Common.Endpoints;
using Sindico.Common.Jobs;
using Sindico.Common.Results;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Building.Endpoints.Polls;

/// <param name="Counting">What a vote stands for, <c>Unit</c> or <c>Person</c>; <c>Unit</c> when it is left out.</param>
public sealed record OpenPollRequest(
    string? Question, string? Explanation, IReadOnlyList<string?>? Options, string? Counting, bool OwnersOnly, DateOnly? LastDay);

public sealed class OpenPoll : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/building/polls", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Opens a poll for the whole building.
    /// </summary>
    /// <remarks>
    ///     Telling the people who can vote, outside the site, is queued in the same save as the poll and happens after
    ///     it, without holding this call.
    /// </remarks>
    private static async Task<IResult> Handle(
        OpenPollRequest request, AppDbContext db, PollDesk desk, IJobQueue jobs, TimeProvider clock, ClaimsPrincipal session,
        HttpContext http, CancellationToken ct)
    {
        if (!EnumName.TryParse<PollCounting>(request.Counting ?? nameof(PollCounting.Unit), out var counting))
            return BuildingErrors.PollCountingInvalid.ToProblem(http);
        var opened = Poll.Open(
            new PollDraft(request.Question, request.Explanation, request.Options ?? [], counting, request.OwnersOnly, request.LastDay ?? default),
            session.UserId(), clock.GetUtcNow());
        if (!opened.IsSuccess) return opened.Error!.ToProblem(http);

        db.Add(opened.Value!);
        jobs.Enqueue(new PollAnnouncement(opened.Value!.Id));
        await db.SaveChangesAsync(ct);
        return Results.Created($"/building/polls/{opened.Value!.Id}", PollResponse.From(await desk.ViewAsync(opened.Value!, session.UserId(), ct), clock));
    }
}
