using System.Security.Claims;
using Sindico.Building.Domain;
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

public sealed record CancelObligationRequest(string? Reason);

public sealed class CancelObligation : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/building/obligations/{id:guid}/cancel", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Closes an obligation that no longer applies, keeping the reason.
    /// </summary>
    private static async Task<IResult> Handle(
        Guid id, CancelObligationRequest request, AppDbContext db, TimeProvider clock, HttpContext http, ClaimsPrincipal session,
        IStringLocalizer<CatalogItem> catalog, IMemberDirectory members, CancellationToken ct)
    {
        var obligation = await db.Set<Obligation>().FirstOrDefaultAsync(o => o.Id == id, ct);
        if (obligation is null) return ObligationErrors.ObligationNotFound.ToProblem(http);
        if (obligation.Cancel(request.Reason, clock.GetUtcNow()) is { } error) return error.ToProblem(http);

        await db.SaveChangesAsync(ct);
        var completions = await db.Set<ObligationCompletion>().AsNoTracking().Where(c => c.ObligationId == id).ToListAsync(ct);
        var details = await CompletionDetails.LoadAsync(db, members, session, completions, ct);
        return Results.Ok(ObligationResponse.From(obligation, completions, CondoCalendar.Today(clock), catalog, details));
    }
}
