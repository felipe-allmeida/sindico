using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Service.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Service.Endpoints.Surveys.OpenSurvey;

public sealed record OpenSurveyRequest(string? Title);

public sealed class OpenSurvey : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/service/surveys", Handle).RequirePermission(Permissions.ServiceWrite).WithTags("Service");

    /// <summary>
    ///     Opens a satisfaction survey to the building.
    /// </summary>
    /// <remarks>
    ///     A condo has one open survey at a time.
    /// </remarks>
    private static async Task<IResult> Handle(
        OpenSurveyRequest request, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        var opened = Survey.Open(request.Title, session.UserId(), clock.GetUtcNow());
        if (!opened.IsSuccess) return opened.Error!.ToProblem(http);
        if (await db.Set<Survey>().AnyAsync(s => s.ClosedAt == null, ct)) return ServiceErrors.SurveyAlreadyOpen.ToProblem(http);

        db.Add(opened.Value!);
        await db.SaveChangesAsync(ct);
        return Results.Created($"/service/surveys/{opened.Value!.Id}", SurveyResponse.From(opened.Value!, [], session.UserId(), true));
    }
}
