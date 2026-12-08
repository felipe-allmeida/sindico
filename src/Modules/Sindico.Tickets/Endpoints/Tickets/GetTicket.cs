using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Tickets.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Tickets.Endpoints.Tickets;

public sealed record MessageResponse(Guid Id, bool FromTeam, bool Mine, string Body, DateTimeOffset At);
public sealed record AttachmentResponse(Guid Id, string FileName, string ContentType, long Size, DateTimeOffset At);
public sealed record TicketDetailsResponse(TicketResponse Ticket, IReadOnlyList<MessageResponse> Messages, IReadOnlyList<AttachmentResponse> Attachments);

public sealed class GetTicket : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/tickets/{id:guid}", Handle).RequirePermission(Permissions.TicketsOpen).WithTags("Tickets");

    /// <summary>
    ///     Returns a request with its messages.
    /// </summary>
    /// <remarks>
    ///     A request of another person answers "not found" to anyone outside the team, so its existence is not
    ///     revealed.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid id, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        var ticket = await db.Set<Ticket>().FirstOrDefaultAsync(t => t.Id == id, ct);
        if (ticket is null || !session.CanSee(ticket)) return TicketErrors.NotFound.ToProblem(http);

        var me = session.UserId();
        var messages = await db.Set<TicketMessage>().Where(m => m.TicketId == id).OrderBy(m => m.At).ThenBy(m => m.Id).ToListAsync(ct);

        var attachments = await db.Set<TicketAttachment>().Where(a => a.TicketId == id).OrderBy(a => a.At).ThenBy(a => a.Id).ToListAsync(ct);
        return Results.Ok(new TicketDetailsResponse(
            TicketResponse.From(ticket, clock.GetUtcNow()),
            messages.Select(m => new MessageResponse(m.Id, m.FromTeam, m.AuthorUserId == me, m.Body, m.At)).ToList(),
            attachments.Select(a => new AttachmentResponse(a.Id, a.FileName, a.ContentType, a.Size, a.At)).ToList()));
    }
}
