using Sindico.Building.Domain;
using Sindico.Common.Conversation;
using Sindico.Common.Endpoints;
using Sindico.Common.Jobs;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Notices;

public sealed class SendNoticeNow : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/building/notices/{id:guid}/send-now", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Makes a notice that waited for its time go out now.
    /// </summary>
    /// <remarks>
    ///     From this call on the notice can no longer be edited or cancelled. One that already went out is refused.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid id, AppDbContext db, IJobQueue jobs, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var notice = await db.Set<Notice>().FirstOrDefaultAsync(n => n.Id == id, ct);
        if (notice is null) return BuildingErrors.NoticeNotFound.ToProblem(http);
        if (notice.SendNow(clock.GetUtcNow()) is { } error) return error.ToProblem(http);

        jobs.Enqueue(new NoticeAnnouncement(notice.Id, notice.ScheduledFor));
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return BuildingErrors.NoticeAlreadySent.ToProblem(http);
        }

        return Results.NoContent();
    }
}
