using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Tickets.Domain;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Tickets.Infrastructure;

/// <summary>
///     Answers whether a person linked to a unit opened a request.
/// </summary>
/// <remarks>
///     A request belongs to the person who opened it, not to a unit, so the people of the unit stand for it.
/// </remarks>
public sealed class TicketUnitHistory(AppDbContext db) : IUnitHistory
{
    public Task<bool> HasAnyAsync(UnitRecord unit, CancellationToken ct) =>
        unit.People.Count == 0
            ? Task.FromResult(false)
            : db.Set<Ticket>().AnyAsync(t => unit.People.Contains(t.OpenedByUserId), ct);
}
