using Sindico.Common.Conversation;
using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Jobs;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Tickets.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Tickets.Endpoints.Tickets;

public sealed class ResolveTicket : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/tickets/{id:guid}/resolve", Handle).RequirePermission(Permissions.TicketsOpen).WithTags("Tickets");

    /// <summary>
    ///     Marks a request as resolved, by the team or by the person who opened it.
    /// </summary>
    private static async Task<IResult> Handle(
        Guid id, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, IJobQueue jobs, HttpContext http, CancellationToken ct)
    {
        var ticket = await db.Set<Ticket>().FirstOrDefaultAsync(t => t.Id == id, ct);
        if (ticket is null || !session.CanSee(ticket)) return TicketErrors.NotFound.ToProblem(http);

        var now = clock.GetUtcNow();
        if (ticket.Resolve(now) is { } error) return error.ToProblem(http);
        if (ticket.OpenedByUserId != session.UserId()) jobs.Enqueue(new RequestUpdate(ticket.CondoId, ticket.OpenedByUserId, ticket.Number, ticket.Subject, null));

        await db.SaveChangesAsync(ct);
        return Results.Ok(TicketResponse.From(ticket, now));
    }
}
