using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Service.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Service.Endpoints.Visits.VoidVisit;

public sealed record VoidVisitRequest(string? Reason);

public sealed class VoidVisit : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/service/visits/{id:guid}/void", Handle).RequirePermission(Permissions.ServiceWrite).WithTags("Service");

    /// <summary>
    ///     Cancels a visit recorded by mistake, with the reason.
    /// </summary>
    /// <remarks>
    ///     The visit stays listed with the reason and stops counting for the week.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid id, VoidVisitRequest request, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var visit = await db.Set<Visit>().FirstOrDefaultAsync(v => v.Id == id, ct);
        if (visit is null) return ServiceErrors.VisitNotFound.ToProblem(http);
        if (visit.Void(request.Reason, clock.GetUtcNow()) is { } error) return error.ToProblem(http);

        await db.SaveChangesAsync(ct);
        var photos = await db.Set<VisitPhoto>().AsNoTracking().Where(p => p.VisitId == id).ToListAsync(ct);
        return Results.Ok(VisitResponse.From(visit, photos));
    }
}
