using System.Security.Claims;
using Sindico.Common.Security;
using Sindico.Tickets.Domain;

namespace Sindico.Tickets.Endpoints;

/// <summary>
///     Provides who the user of the session is to a request: the team, who sees every request, or a person, who sees
///     only their own.
/// </summary>
public static class TicketAccess
{
    public static Guid UserId(this ClaimsPrincipal session) =>
        Guid.TryParse(session.FindFirstValue("sub"), out var id) ? id : Guid.Empty;

    public static bool IsTeam(this ClaimsPrincipal session) => session.Can(Permissions.TicketsHandle);

    public static bool CanSee(this ClaimsPrincipal session, Ticket ticket) =>
        session.IsTeam() || ticket.OpenedByUserId == session.UserId();
}

public sealed record TicketResponse(
    Guid Id, long Number, string Subject, string Category, string Status, Guid OpenedByUserId, DateTimeOffset OpenedAt,
    DateTimeOffset ResponseDueAt, DateTimeOffset? FirstResponseAt, DateTimeOffset? ResolvedAt, string ResponseState, bool Urgent,
    DateTimeOffset? AlertedAt)
{
    public static TicketResponse From(Ticket t, DateTimeOffset now) => new(
        t.Id, t.Number, t.Subject, t.Category.ToString(), t.Status.ToString(), t.OpenedByUserId, t.OpenedAt,
        t.ResponseDueAt, t.FirstResponseAt, t.ResolvedAt, t.ResponseStateAt(now).ToString(), t.Urgent, t.AlertedAt);
}
