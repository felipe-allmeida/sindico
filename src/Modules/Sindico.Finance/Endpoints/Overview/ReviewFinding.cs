using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Time;
using Sindico.Finance.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Finance.Endpoints.Overview;

public sealed record ReviewFindingRequest(string? Month, string? Verdict, string? Note);

public sealed record ReviewResponse(string Key, string Verdict, string Note, DateTimeOffset ReviewedAt);

public sealed class ReviewFinding : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/finance/findings/{key}", Handle).RequirePermission(Permissions.FinanceWrite).WithTags("Finance");

    /// <summary>
    ///     Records what the team concluded about a finding of a month: it is right, or it is a problem, with a note.
    /// </summary>
    /// <remarks>
    ///     The finding has to be one the month still points out. Reviewing again replaces the verdict and the note.
    /// </remarks>
    private static async Task<IResult> Handle(
        string key, ReviewFindingRequest request, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, HttpContext http,
        CancellationToken ct)
    {
        if (string.IsNullOrEmpty(request.Month) || FinanceSession.ParseMonth(request.Month, CondoCalendar.Today(clock)) is not { } month)
            return FinanceErrors.InvalidMonth.ToProblem(http);
        var finding = (await MonthLedger.LoadAsync(db, month, ct)).Findings().FirstOrDefault(f => f.Key == key);
        if (finding is null) return FinanceErrors.FindingNotFound.ToProblem(http);

        var review = await db.Set<FindingReview>().FirstOrDefaultAsync(r => r.FindingKey == key, ct);
        if (review is null)
        {
            var created = FindingReview.Create(finding, request.Verdict, request.Note, session.UserId(), clock.GetUtcNow());
            if (!created.IsSuccess) return created.Error!.ToProblem(http);
            db.Add(review = created.Value!);
        }
        else if (review.Change(request.Verdict, request.Note, session.UserId(), clock.GetUtcNow()) is { } error)
        {
            return error.ToProblem(http);
        }

        await db.SaveChangesAsync(ct);
        return Results.Ok(new ReviewResponse(review.FindingKey, review.Verdict.ToString(), review.Note, review.ReviewedAt));
    }
}
