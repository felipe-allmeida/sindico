using Sindico.Common.Results;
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

public sealed class ListTickets : IEndpoint
{
    public const int MaxItems = 200;

    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/tickets", Handle).RequirePermission(Permissions.TicketsOpen).WithTags("Tickets");

    /// <summary>
    ///     Lists requests: every request for the team, and only their own for anyone else.
    /// </summary>
    /// <remarks>
    ///     Urgent requests not yet resolved come first. Then requests waiting for the team, by deadline; the others
    ///     follow by latest activity. At most <see cref="MaxItems" /> are returned.
    /// </remarks>
    private static async Task<IResult> Handle(
        string? status, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        var query = db.Set<Ticket>().AsQueryable();
        if (!session.IsTeam())
        {
            var me = session.UserId();
            query = query.Where(t => t.OpenedByUserId == me);
        }

        if (!string.IsNullOrEmpty(status))
        {
            if (!EnumName.TryParse<TicketStatus>(status, out var wanted))
                return TicketErrors.InvalidStatus.ToProblem(http);
            query = query.Where(t => t.Status == wanted);
        }

        var tickets = await query
            .OrderBy(t => t.Urgent && t.Status != TicketStatus.Resolved ? 0 : 1)
            .ThenBy(t => t.Status == TicketStatus.Open ? 0 : 1)
            .ThenBy(t => t.Status == TicketStatus.Open ? t.ResponseDueAt : DateTimeOffset.MinValue)
            .ThenByDescending(t => t.LastActivityAt)
            .Take(MaxItems)
            .ToListAsync(ct);

        var now = clock.GetUtcNow();
        return Results.Ok(tickets.Select(t => TicketResponse.From(t, now)));
    }
}
