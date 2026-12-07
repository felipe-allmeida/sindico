using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Time;
using Sindico.Persistence;
using Sindico.Service.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Service.Endpoints.Visits.RecordVisit;

public sealed record RecordVisitRequest(DateOnly? Date, string? Notes);

public sealed class RecordVisit : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/service/visits", Handle).RequirePermission(Permissions.ServiceWrite).WithTags("Service");

    /// <summary>
    ///     Records a visit to the building with what was seen.
    /// </summary>
    /// <remarks>
    ///     The photos are sent afterwards, one at a time.
    /// </remarks>
    private static async Task<IResult> Handle(
        RecordVisitRequest request, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        var recorded = Visit.Record(request.Date, request.Notes, session.UserId(), CondoCalendar.Today(clock), clock.GetUtcNow());
        if (!recorded.IsSuccess) return recorded.Error!.ToProblem(http);

        db.Add(recorded.Value!);
        await db.SaveChangesAsync(ct);
        return Results.Created($"/service/visits/{recorded.Value!.Id}", VisitResponse.From(recorded.Value!, []));
    }
}
