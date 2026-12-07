using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Service;
using Sindico.Persistence;
using Sindico.Tickets.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Tickets.Endpoints.Tickets.OpenTicket;

public sealed record OpenTicketRequest(string? Subject, string? Category, string? Body);
public sealed record OpenTicketResponse(Guid Id, DateTimeOffset ResponseDueAt);

public sealed class OpenTicket : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/tickets", Handle).RequirePermission(Permissions.TicketsOpen).WithTags("Tickets");

    /// <summary>
    ///     Opens a request with its first message and starts the response clock.
    /// </summary>
    private static async Task<IResult> Handle(
        OpenTicketRequest request, AppDbContext db, IServiceTerms contract, TimeProvider clock, ClaimsPrincipal session, HttpContext http,
        CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var terms = await contract.CurrentAsync(ct);
        var opened = Ticket.Open(session.UserId(), request.Subject, request.Category, now, terms.ResponseHours);
        if (!opened.IsSuccess) return opened.Error!.ToProblem(http);
        var ticket = opened.Value!;

        var message = TicketMessage.Create(ticket.Id, session.UserId(), fromTeam: false, request.Body, now);
        if (!message.IsSuccess) return message.Error!.ToProblem(http);

        db.Add(ticket);
        db.Add(message.Value!);
        await db.SaveChangesAsync(ct);
        return Results.Created($"/tickets/{ticket.Id}", new OpenTicketResponse(ticket.Id, ticket.ResponseDueAt));
    }
}
