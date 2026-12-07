using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Service.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Service.Endpoints.Surveys.AnswerSurvey;

public sealed record AnswerSurveyRequest(int? Score, string? Comment);

public sealed class AnswerSurvey : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/service/surveys/{id:guid}/answer", Handle).RequirePermission(Permissions.ServiceRead).WithTags("Service");

    /// <summary>
    ///     Records the answer of the user of the session to an open survey, replacing the previous one.
    /// </summary>
    /// <remarks>
    ///     The management team is the one being evaluated and does not answer.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid id, AnswerSurveyRequest request, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, HttpContext http,
        CancellationToken ct)
    {
        if (session.IsTeam()) return ServiceErrors.TeamDoesNotAnswer.ToProblem(http);
        var survey = await db.Set<Survey>().AsNoTracking().FirstOrDefaultAsync(s => s.Id == id, ct);
        if (survey is null) return ServiceErrors.SurveyNotFound.ToProblem(http);

        var userId = session.UserId();
        var previous = await db.Set<SurveyAnswer>().FirstOrDefaultAsync(a => a.SurveyId == id && a.UserId == userId, ct);
        var answered = survey.Answer(previous, request.Score, request.Comment, userId, clock.GetUtcNow());
        if (!answered.IsSuccess) return answered.Error!.ToProblem(http);

        if (previous is null) db.Add(answered.Value!);
        await db.SaveChangesAsync(ct);
        var answers = await db.Set<SurveyAnswer>().AsNoTracking().Where(a => a.SurveyId == id).ToListAsync(ct);
        return Results.Ok(SurveyResponse.From(survey, answers, userId, false));
    }
}
