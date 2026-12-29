using System.Security.Claims;
using Sindico.Building.Domain;
using Sindico.Building.Infrastructure;
using Sindico.Common.Endpoints;
using Sindico.Common.Jobs;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Localization;
using Sindico.Common.Time;

namespace Sindico.Building.Endpoints.Obligations;

/// <param name="Company">Who did the service; required once the obligation has a due date.</param>
public sealed record CompleteObligationRequest(DateOnly? DoneOn, string? Note, Guid? DocumentId, string? Company = null);

public sealed class CompleteObligation : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/building/obligations/{id:guid}/completion", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Records that an obligation was done, with the document that proves it when there is one.
    /// </summary>
    /// <remarks>
    ///     A repeating obligation gets its next due date; one that happens once is closed. Without a document the
    ///     record stands and shows as missing the report.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid id, CompleteObligationRequest request, AppDbContext db, IJobQueue jobs, TimeProvider clock, ClaimsPrincipal session,
        HttpContext http, IStringLocalizer<CatalogItem> catalog, IMemberDirectory members, CancellationToken ct)
    {
        var obligation = await db.Set<Obligation>().FirstOrDefaultAsync(o => o.Id == id, ct);
        if (obligation is null) return ObligationErrors.ObligationNotFound.ToProblem(http);
        if (request.DocumentId is { } documentId
            && !await db.Set<Document>().AnyAsync(d => d.Id == documentId && d.RemovedAt == null, ct))
            return BuildingErrors.DocumentNotFound.ToProblem(http);

        var today = CondoCalendar.Today(clock);
        var done = obligation.Complete(request.DoneOn, request.Company, request.Note, request.DocumentId, session.UserId(), today, clock.GetUtcNow());
        if (!done.IsSuccess) return done.Error!.ToProblem(http);

        db.Add(done.Value!);
        ObligationReminders.Schedule(jobs, obligation, clock.GetUtcNow());
        await db.SaveChangesAsync(ct);
        var completions = await db.Set<ObligationCompletion>().AsNoTracking().Where(c => c.ObligationId == id).ToListAsync(ct);
        var details = await CompletionDetails.LoadAsync(db, members, session, completions, ct);
        return Results.Ok(ObligationResponse.From(obligation, completions, today, catalog, details));
    }
}
