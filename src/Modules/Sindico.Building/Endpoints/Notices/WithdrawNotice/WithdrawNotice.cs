using System.Security.Claims;
using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Building.Endpoints.Notices.WithdrawNotice;

public sealed class WithdrawNotice : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/building/notices/{id:guid}/withdraw", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Withdraws a notice, which stops being listed.
    /// </summary>
    private static async Task<IResult> Handle(Guid id, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var notice = await db.Set<Notice>().FirstOrDefaultAsync(n => n.Id == id, ct);
        if (notice is null) return BuildingErrors.NoticeNotFound.ToProblem(http);
        if (notice.Withdraw(clock.GetUtcNow()) is { } error) return error.ToProblem(http);

        await db.SaveChangesAsync(ct);
        return Results.NoContent();
    }
}
