using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Service.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Service.Endpoints.Surveys.ListSurveyComments;

public sealed class ListSurveyComments : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/service/surveys/{id:guid}/comments", Handle).RequirePermission(Permissions.ServiceWrite).WithTags("Service");

    /// <summary>
    ///     Returns the comments written in a survey, each with its score and without who wrote it.
    /// </summary>
    /// <remarks>
    ///     Only the team reads the comments. They come ordered by score and text, never by time, so that the order
    ///     does not tell who answered.
    /// </remarks>
    private static async Task<IResult> Handle(Guid id, AppDbContext db, HttpContext http, CancellationToken ct)
    {
        if (!await db.Set<Survey>().AnyAsync(s => s.Id == id, ct)) return ServiceErrors.SurveyNotFound.ToProblem(http);

        var comments = await db.Set<SurveyAnswer>().AsNoTracking()
            .Where(a => a.SurveyId == id && a.Comment != "").OrderBy(a => a.Score).ThenBy(a => a.Comment)
            .Select(a => new CommentResponse(a.Score, a.Comment)).ToListAsync(ct);
        return Results.Ok(comments);
    }
}
