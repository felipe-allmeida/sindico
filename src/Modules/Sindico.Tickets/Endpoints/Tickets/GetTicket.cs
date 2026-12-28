using System.Security.Claims;
using Sindico.Common.Audit;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Tickets.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Tickets.Endpoints.Tickets;

/// <summary>
///     Represents a message of a request as the reader may see it.
/// </summary>
/// <param name="Origin">Who wrote it: <c>Person</c>, <c>Team</c> or <c>Assistant</c>.</param>
/// <param name="Mine">Whether the reader wrote it.</param>
/// <param name="AuthorName">
///     The name of who wrote it. A message of the team carries it for every reader; a message of the person carries it
///     only for the team; a message of the assistant has none.
/// </param>
/// <param name="AuthorRole">The role of who answered for the team, by its name; nothing else about that person is sent.</param>
public sealed record MessageResponse(
    Guid Id, string Origin, bool Mine, string? AuthorName, string? AuthorRole, string Body, DateTimeOffset At);

/// <summary>
///     Represents a file of a request.
/// </summary>
/// <param name="Origin">Who sent it: <c>Person</c> or <c>Team</c>.</param>
/// <param name="Mine">Whether the reader sent it.</param>
public sealed record AttachmentResponse(Guid Id, string FileName, string ContentType, long Size, DateTimeOffset At, string Origin, bool Mine);

/// <summary>
///     Represents something that happened to a request, other than a message.
/// </summary>
/// <param name="Kind">The name of a <see cref="TicketEventKind" />.</param>
/// <param name="ActorName">Who did it, or <see langword="null" /> when the system did or the person is not known.</param>
/// <param name="ThroughAssistant">Whether it was done in the conversation with the assistant.</param>
public sealed record TicketEventResponse(string Kind, DateTimeOffset At, string? ActorName, bool ThroughAssistant);

/// <param name="Events">What happened to the request, for the team; <see langword="null" /> for anyone else.</param>
public sealed record TicketDetailsResponse(
    TicketResponse Ticket, IReadOnlyList<MessageResponse> Messages, IReadOnlyList<AttachmentResponse> Attachments,
    IReadOnlyList<TicketEventResponse>? Events);

public sealed class GetTicket : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/tickets/{id:guid}", Handle).RequirePermission(Permissions.TicketsOpen).WithTags("Tickets");

    /// <summary>
    ///     Returns a request with its messages, its files and, for the team, what happened to it.
    /// </summary>
    /// <remarks>
    ///     A request of another person answers "not found" to anyone outside the team, so its existence is not
    ///     revealed. Who opened it reads the name and the role of who answered and nothing else about them; the events
    ///     and the names of who did them go only to the team.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid id, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, IMemberDirectory members, IChangeTrail trail,
        HttpContext http, CancellationToken ct)
    {
        var ticket = await db.Set<Ticket>().FirstOrDefaultAsync(t => t.Id == id, ct);
        if (ticket is null || !session.CanSee(ticket)) return TicketErrors.NotFound.ToProblem(http);

        var me = session.UserId();
        var team = session.IsTeam();
        // Ordered here: the identifiers are made in order of time, which the database does not follow when it sorts them.
        var messages = (await db.Set<TicketMessage>().AsNoTracking().Where(m => m.TicketId == id).ToListAsync(ct))
            .OrderBy(m => m.At).ThenBy(m => m.Id).ToList();
        var attachments = (await db.Set<TicketAttachment>().AsNoTracking().Where(a => a.TicketId == id).ToListAsync(ct))
            .OrderBy(a => a.At).ThenBy(a => a.Id).ToList();
        var events = team ? TicketTimeline.From(await trail.OfAsync(nameof(Ticket), ticket.Id, ct)) : null;

        var writers = messages.Where(m => m.Origin == MessageOrigin.Team).Select(m => m.AuthorUserId);
        var people = team ? writers.Append(ticket.OpenedByUserId).Concat(events!.Select(e => e.ActorUserId).OfType<Guid>()) : writers;
        List<Guid> asked = [.. people.Distinct()];
        var names = await members.NamesAsync(asked, ct);
        // A message older than the kept role shows the role its author has now.
        var roles = await members.RolesAsync([.. messages.Where(m => m is { Origin: MessageOrigin.Team, AuthorRole: null }).Select(m => m.AuthorUserId).Distinct()], ct);

        MessageResponse Shown(TicketMessage m) => m.Origin switch
        {
            MessageOrigin.Team => new(m.Id, m.Origin.ToString(), m.AuthorUserId == me, m.AuthorName ?? names.GetValueOrDefault(m.AuthorUserId),
                m.AuthorRole ?? roles.GetValueOrDefault(m.AuthorUserId), m.Body, m.At),
            MessageOrigin.Person => new(m.Id, m.Origin.ToString(), m.AuthorUserId == me, team ? names.GetValueOrDefault(m.AuthorUserId) : null, null, m.Body, m.At),
            _ => new(m.Id, m.Origin.ToString(), false, null, null, m.Body, m.At),
        };

        return Results.Ok(new TicketDetailsResponse(
            TicketResponse.From(ticket, clock.GetUtcNow()),
            [.. messages.Select(Shown)],
            [.. attachments.Select(a => new AttachmentResponse(a.Id, a.FileName, a.ContentType, a.Size, a.At,
                (a.AddedByUserId == ticket.OpenedByUserId ? MessageOrigin.Person : MessageOrigin.Team).ToString(), a.AddedByUserId == me))],
            events is null ? null : [.. events.Select(e => new TicketEventResponse(
                e.Kind.ToString(), e.At, e.ActorUserId is { } actor ? names.GetValueOrDefault(actor) : null, e.ThroughAssistant))]));
    }
}
