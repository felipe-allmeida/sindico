using Sindico.Common.Conversation;
using Sindico.Common.Results;
using Sindico.Common.Service;
using Sindico.Persistence;
using Sindico.Tickets.Domain;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Tickets.Infrastructure;

/// <summary>
///     Opens and lists requests on behalf of a person, with the same rules as the endpoints of the site.
/// </summary>
public sealed class RequestDesk(AppDbContext db, IServiceTerms contract, TimeProvider clock) : IRequestDesk
{
    public IReadOnlyList<string> Categories { get; } = Enum.GetNames<TicketCategory>();

    public async Task<Result<OpenedRequest>> OpenAsync(Guid userId, string? subject, string? category, string? body, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var terms = await contract.CurrentAsync(ct);
        var opened = Ticket.Open(userId, subject, category, now, terms.ResponseHours);
        if (!opened.IsSuccess) return opened.Error!;
        var ticket = opened.Value!;

        var message = TicketMessage.Create(ticket.Id, userId, fromTeam: false, body, now);
        if (!message.IsSuccess) return message.Error!;

        db.Add(ticket);
        db.Add(message.Value!);
        await db.SaveChangesAsync(ct);
        return new OpenedRequest(ticket.Id, ticket.ResponseDueAt);
    }

    public async Task<IReadOnlyList<RequestLine>> OpenedByAsync(Guid userId, int take, CancellationToken ct)
    {
        var tickets = await db.Set<Ticket>()
            .Where(t => t.OpenedByUserId == userId)
            .OrderByDescending(t => t.OpenedAt)
            .Take(take)
            .Select(t => new { t.Subject, t.Status, t.OpenedAt })
            .ToListAsync(ct);
        return [.. tickets.Select(t => new RequestLine(t.Subject, t.Status.ToString(), t.OpenedAt))];
    }
}
