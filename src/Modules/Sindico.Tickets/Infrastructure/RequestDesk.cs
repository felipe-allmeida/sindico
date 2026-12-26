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
public sealed class RequestDesk(AppDbContext db, IServiceTerms contract, TimeProvider clock, UrgentAlert alert) : IRequestDesk
{
    public IReadOnlyList<string> Categories { get; } = Enum.GetNames<TicketCategory>();

    public async Task<Result<OpenedRequest>> OpenAsync(
        Guid userId, string? subject, string? category, string? body, bool urgent, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var terms = await contract.CurrentAsync(ct);
        var opened = Ticket.Open(userId, subject, category, now, terms.ResponseHours, urgent);
        if (!opened.IsSuccess) return opened.Error!;
        var ticket = opened.Value!;

        var message = TicketMessage.Create(ticket.Id, userId, fromTeam: false, body, now);
        if (!message.IsSuccess) return message.Error!;

        db.Add(ticket);
        db.Add(message.Value!);
        await db.SaveChangesAsync(ct);

        // The request is saved first, so the alert carries its protocol number and an e-mail failure loses nothing.
        if (urgent && await alert.SendAsync(ticket, message.Value!.Body, ct)) await db.SaveChangesAsync(ct);
        return new OpenedRequest(ticket.Id, ticket.Number, ticket.ResponseDueAt);
    }

    public async Task<IReadOnlyList<RequestLine>> OpenedByAsync(Guid userId, int take, CancellationToken ct)
    {
        var tickets = await db.Set<Ticket>()
            .Where(t => t.OpenedByUserId == userId)
            .OrderByDescending(t => t.OpenedAt)
            .Take(take)
            .Select(t => new { t.Id, t.Subject, t.Status, t.OpenedAt })
            .ToListAsync(ct);
        return [.. tickets.Select(t => new RequestLine(t.Id, t.Subject, t.Status.ToString(), t.OpenedAt))];
    }

    public async Task<Result<string>> AddMessageAsync(Guid userId, Guid requestId, string? body, CancellationToken ct)
    {
        var ticket = await db.Set<Ticket>().FirstOrDefaultAsync(t => t.Id == requestId && t.OpenedByUserId == userId, ct);
        if (ticket is null) return TicketErrors.NotFound;
        var now = clock.GetUtcNow();
        var message = TicketMessage.Create(ticket.Id, userId, fromTeam: false, body, now);
        if (!message.IsSuccess) return message.Error!;
        ticket.RegisterMessage(MessageOrigin.Person, now);
        db.Add(message.Value!);
        await db.SaveChangesAsync(ct);
        return ticket.Subject;
    }

    public async Task NoteAsync(Guid userId, Guid requestId, string? said, CancellationToken ct)
    {
        var ticket = await db.Set<Ticket>().FirstOrDefaultAsync(t => t.Id == requestId && t.OpenedByUserId == userId, ct);
        if (ticket is null) return;
        var now = clock.GetUtcNow();
        var text = (said ?? "").Trim();
        var message = TicketMessage.FromAssistant(ticket.Id, text.Length > TicketMessage.BodyMaxLength ? text[..TicketMessage.BodyMaxLength] : text, now);
        if (!message.IsSuccess) return;
        ticket.RegisterMessage(MessageOrigin.Assistant, now);
        db.Add(message.Value!);
        await db.SaveChangesAsync(ct);
    }

    public async Task<Result<string>> AttachAsync(Guid userId, Guid requestId, IReadOnlyList<StoredFile> files, CancellationToken ct)
    {
        var ticket = await db.Set<Ticket>().FirstOrDefaultAsync(t => t.Id == requestId && t.OpenedByUserId == userId, ct);
        if (ticket is null) return TicketErrors.NotFound;
        var held = await db.Set<TicketAttachment>().CountAsync(a => a.TicketId == ticket.Id, ct);
        if (held + files.Count > TicketAttachment.MaxPerTicket) return TicketErrors.TooManyFiles;

        var now = clock.GetUtcNow();
        db.AddRange(files.Select(f => new TicketAttachment(f.Id, ticket.Id, userId, f.Name, f.ContentType, f.Size, now)));
        await db.SaveChangesAsync(ct);
        return ticket.Subject;
    }

    public async Task<IReadOnlyDictionary<Guid, long>> NumbersAsync(IReadOnlyCollection<Guid> requestIds, CancellationToken ct) =>
        requestIds.Count == 0
            ? new Dictionary<Guid, long>()
            : await db.Set<Ticket>().AsNoTracking().Where(t => requestIds.Contains(t.Id)).ToDictionaryAsync(t => t.Id, t => t.Number, ct);
}
