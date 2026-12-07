using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Service.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Service.Endpoints.Surveys.ListSurveys;

public sealed class ListSurveys : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/service/surveys", Handle).RequirePermission(Permissions.ServiceRead).WithTags("Service");

    public const int MaxItems = 24;

    /// <summary>
    ///     Returns the latest surveys, newest first, each with the answer of the reader and the result.
    /// </summary>
    /// <remarks>
    ///     The result of a closed survey is open to every person of the condo. While a survey is open, only the team
    ///     sees the partial result.
    /// </remarks>
    private static async Task<IResult> Handle(AppDbContext db, ClaimsPrincipal session, CancellationToken ct)
    {
        var surveys = await db.Set<Survey>().AsNoTracking().OrderByDescending(s => s.OpenedAt).Take(MaxItems).ToListAsync(ct);
        var ids = surveys.Select(s => s.Id).ToList();
        var answers = (await db.Set<SurveyAnswer>().AsNoTracking().Where(a => ids.Contains(a.SurveyId)).ToListAsync(ct)).ToLookup(a => a.SurveyId);
        var (reader, team) = (session.UserId(), session.IsTeam());

        return Results.Ok(surveys.Select(s => SurveyResponse.From(s, [.. answers[s.Id]], reader, team)));
    }
}
