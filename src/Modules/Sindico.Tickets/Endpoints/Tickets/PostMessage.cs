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

public sealed record PostMessageRequest(string? Body);

public sealed class PostMessage : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/tickets/{id:guid}/messages", Handle).RequirePermission(Permissions.TicketsOpen).WithTags("Tickets");

    /// <summary>
    ///     Adds a message to a request.
    /// </summary>
    /// <remarks>
    ///     A message counts as from the team when its author handles requests and did not open this one. The first
    ///     such message stamps the first response with the server clock.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid id, PostMessageRequest request, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, IJobQueue jobs,
        HttpContext http, CancellationToken ct)
    {
        var ticket = await db.Set<Ticket>().FirstOrDefaultAsync(t => t.Id == id, ct);
        if (ticket is null || !session.CanSee(ticket)) return TicketErrors.NotFound.ToProblem(http);

        var now = clock.GetUtcNow();
        var fromTeam = session.IsTeam() && ticket.OpenedByUserId != session.UserId();
        var message = TicketMessage.Create(ticket.Id, session.UserId(), fromTeam, request.Body, now);
        if (!message.IsSuccess) return message.Error!.ToProblem(http);

        ticket.RegisterMessage(fromTeam, now);
        db.Add(message.Value!);
        // Whoever opened the request hears the answer where they talk to the building.
        if (fromTeam) jobs.Enqueue(new RequestUpdate(ticket.CondoId, ticket.OpenedByUserId, ticket.Number, ticket.Subject, message.Value!.Body));
        await db.SaveChangesAsync(ct);
        return Results.Created($"/tickets/{ticket.Id}", TicketResponse.From(ticket, now));
    }
}
