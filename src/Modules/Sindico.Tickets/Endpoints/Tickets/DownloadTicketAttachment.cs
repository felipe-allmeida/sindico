using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Files;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Tickets.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Tickets.Endpoints.Tickets;

public sealed class DownloadTicketAttachment : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/tickets/{id:guid}/attachments/{attachmentId:guid}/file", Handle)
            .RequirePermission(Permissions.TicketsOpen).WithTags("Tickets");

    /// <summary>
    ///     Returns a file of a request.
    /// </summary>
    /// <remarks>
    ///     Like the request itself, a file of the request of another person answers "not found" to anyone outside
    ///     the team. The content type is the one found when the file was stored.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid id, Guid attachmentId, AppDbContext db, IFileStore store, ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        var ticket = await db.Set<Ticket>().AsNoTracking().FirstOrDefaultAsync(t => t.Id == id, ct);
        var attachment = ticket is not null && session.CanSee(ticket)
            ? await db.Set<TicketAttachment>().AsNoTracking().FirstOrDefaultAsync(a => a.Id == attachmentId && a.TicketId == id, ct)
            : null;
        var content = attachment is null ? null : store.OpenRead(FileRules.StorageKey(attachment.CondoId, attachment.Id));
        if (attachment is null || content is null) return TicketErrors.AttachmentNotFound.ToProblem(http);

        http.Response.Headers.XContentTypeOptions = "nosniff";
        http.Response.Headers.CacheControl = "private, no-store";
        return Results.File(content, attachment.ContentType, attachment.FileName);
    }
}
