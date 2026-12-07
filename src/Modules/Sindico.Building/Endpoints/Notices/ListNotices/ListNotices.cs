using System.Security.Claims;
using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Notices.ListNotices;

public sealed class ListNotices : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/building/notices", Handle).RequirePermission(Permissions.BuildingRead).WithTags("Building");

    public const int MaxItems = 100;

    /// <summary>
    ///     Returns the notices that were not withdrawn, newest first.
    /// </summary>
    private static async Task<IResult> Handle(AppDbContext db, CancellationToken ct)
    {
        var notices = await db.Set<Notice>().AsNoTracking()
            .Where(n => n.WithdrawnAt == null).OrderByDescending(n => n.PublishedAt).Take(MaxItems).ToListAsync(ct);
        return Results.Ok(notices.Select(NoticeResponse.From));
    }
}
