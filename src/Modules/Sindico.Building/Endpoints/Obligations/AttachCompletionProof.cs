using System.Security.Claims;
using Sindico.Building.Domain;
using Sindico.Building.Infrastructure;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Localization;
using Sindico.Common.Time;

namespace Sindico.Building.Endpoints.Obligations;

public sealed record AttachCompletionProofRequest(Guid? DocumentId);

public sealed class AttachCompletionProof : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/building/obligations/{id:guid}/completions/{completionId:guid}/proof", Handle)
            .RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Gives a record of an obligation the document that proves it, when the record was left without one.
    /// </summary>
    /// <remarks>
    ///     The document is one of the building, stored before this call, as when the obligation is recorded with its
    ///     proof. A record that has its proof is refused; one whose proof was removed from the documents takes another.
    ///     The record of a closed obligation takes its proof too, since the service was done all the same.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid id, Guid completionId, AttachCompletionProofRequest request, AppDbContext db, TimeProvider clock, ClaimsPrincipal session,
        HttpContext http, IStringLocalizer<CatalogItem> catalog, IMemberDirectory members, CancellationToken ct)
    {
        var obligation = await db.Set<Obligation>().AsNoTracking().FirstOrDefaultAsync(o => o.Id == id, ct);
        if (obligation is null) return ObligationErrors.ObligationNotFound.ToProblem(http);
        var completion = await db.Set<ObligationCompletion>().FirstOrDefaultAsync(c => c.Id == completionId && c.ObligationId == id, ct);
        if (completion is null) return ObligationErrors.CompletionNotFound.ToProblem(http);
        if (request.DocumentId is not { } documentId
            || !await db.Set<Document>().AnyAsync(d => d.Id == documentId && d.RemovedAt == null, ct))
            return BuildingErrors.DocumentNotFound.ToProblem(http);

        var current = completion.DocumentId;
        var proofRemoved = current is not null && !await db.Set<Document>().AnyAsync(d => d.Id == current && d.RemovedAt == null, ct);
        if (completion.AttachProof(documentId, proofRemoved) is { } error) return error.ToProblem(http);

        await db.SaveChangesAsync(ct);
        var completions = await db.Set<ObligationCompletion>().AsNoTracking().Where(c => c.ObligationId == id).ToListAsync(ct);
        var details = await CompletionDetails.LoadAsync(db, members, session, completions, ct);
        return Results.Ok(ObligationResponse.From(obligation, completions, CondoCalendar.Today(clock), catalog, details));
    }
}
