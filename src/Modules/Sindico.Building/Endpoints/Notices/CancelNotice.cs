using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Notices;

public sealed class CancelNotice : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/building/notices/{id:guid}/cancel", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Cancels a notice that has not gone out yet, so that nobody receives it.
    /// </summary>
    /// <remarks>
    ///     The notice stops being listed and its job, when the time comes, sends nothing. One that already went out is
    ///     refused: it can only be withdrawn.
    /// </remarks>
    private static async Task<IResult> Handle(Guid id, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var notice = await db.Set<Notice>().FirstOrDefaultAsync(n => n.Id == id, ct);
        if (notice is null) return BuildingErrors.NoticeNotFound.ToProblem(http);
        if (notice.Cancel(clock.GetUtcNow()) is { } error) return error.ToProblem(http);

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
