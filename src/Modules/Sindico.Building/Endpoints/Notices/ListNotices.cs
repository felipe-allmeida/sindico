using System.Security.Claims;
using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Notices;

public sealed class ListNotices : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/building/notices", Handle).RequirePermission(Permissions.BuildingRead).WithTags("Building");

    public const int MaxItems = 100;

    /// <summary>
    ///     Returns the notices that were not withdrawn, newest first.
    /// </summary>
    /// <remarks>
    ///     How the sending outside the site went and who published each notice are shown only to who can publish
    ///     notices.
    /// </remarks>
    private static async Task<IResult> Handle(
        AppDbContext db, Sindico.Common.Conversation.IAnnouncementLog log, IMemberDirectory members, ClaimsPrincipal session,
        CancellationToken ct)
    {
        var notices = await db.Set<Notice>().AsNoTracking()
            .Where(n => n.WithdrawnAt == null).OrderByDescending(n => n.PublishedAt).Take(MaxItems).ToListAsync(ct);
        var ids = notices.Select(n => n.Id).ToList();
        var attachments = await db.Set<NoticeAttachment>().AsNoTracking().Where(a => ids.Contains(a.NoticeId)).ToListAsync(ct);
        var team = session.Can(Permissions.BuildingWrite);
        var deliveries = team ? await log.ForAsync(ids, ct) : new Dictionary<Guid, Sindico.Common.Conversation.AnnouncementLine>();
        var names = team
            ? await members.NamesAsync([.. notices.Select(n => n.PublishedByUserId).Distinct()], ct)
            : new Dictionary<Guid, string>();
        return Results.Ok(notices.Select(n =>
            NoticeResponse.From(n, attachments, deliveries.GetValueOrDefault(n.Id), names.GetValueOrDefault(n.PublishedByUserId))));
    }
}
