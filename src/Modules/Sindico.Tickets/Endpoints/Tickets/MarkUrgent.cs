using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Tickets.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Tickets.Endpoints.Tickets;

public sealed record MarkUrgentRequest(bool Urgent);

public sealed class MarkUrgent : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/tickets/{id:guid}/urgent", Handle).RequirePermission(Permissions.TicketsHandle).WithTags("Tickets");

    /// <summary>
    ///     Marks or unmarks a request as urgent, by the team.
    /// </summary>
    /// <remarks>
    ///     Only the mark changes: the deadline and the time the team was alerted stay as the server clock stamped them,
    ///     and nobody is e-mailed, because the team is who marks it.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid id, MarkUrgentRequest request, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var ticket = await db.Set<Ticket>().FirstOrDefaultAsync(t => t.Id == id, ct);
        if (ticket is null) return TicketErrors.NotFound.ToProblem(http);

        ticket.MarkUrgent(request.Urgent);
        await db.SaveChangesAsync(ct);
        return Results.Ok(TicketResponse.From(ticket, clock.GetUtcNow()));
    }
}
