using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Service.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Service.Endpoints.Surveys.CloseSurvey;

public sealed class CloseSurvey : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/service/surveys/{id:guid}/close", Handle).RequirePermission(Permissions.ServiceWrite).WithTags("Service");

    /// <summary>
    ///     Closes a survey, which stops taking answers and shows its result to the whole building.
    /// </summary>
    private static async Task<IResult> Handle(
        Guid id, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        var survey = await db.Set<Survey>().FirstOrDefaultAsync(s => s.Id == id, ct);
        if (survey is null) return ServiceErrors.SurveyNotFound.ToProblem(http);
        if (survey.Close(clock.GetUtcNow()) is { } error) return error.ToProblem(http);

        await db.SaveChangesAsync(ct);
        var answers = await db.Set<SurveyAnswer>().AsNoTracking().Where(a => a.SurveyId == id).ToListAsync(ct);
        return Results.Ok(SurveyResponse.From(survey, answers, session.UserId(), true));
    }
}
