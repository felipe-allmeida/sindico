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

public sealed record SetDueDateRequest(DateOnly? DueDate);

public sealed class SetObligationDueDate : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/building/obligations/{id:guid}/due-date", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Dates an obligation of the catalog that was never done.
    /// </summary>
    private static async Task<IResult> Handle(
        Guid id, SetDueDateRequest request, AppDbContext db, IJobQueue jobs, TimeProvider clock, HttpContext http,
        IStringLocalizer<CatalogItem> catalog, CancellationToken ct)
    {
        var obligation = await db.Set<Obligation>().FirstOrDefaultAsync(o => o.Id == id, ct);
        if (obligation is null) return ObligationErrors.ObligationNotFound.ToProblem(http);
        if (obligation.SetDueDate(request.DueDate) is { } error) return error.ToProblem(http);
        ObligationReminders.Schedule(jobs, obligation, clock.GetUtcNow());

        await db.SaveChangesAsync(ct);
        return Results.Ok(ObligationResponse.From(obligation, [], CondoCalendar.Today(clock), catalog));
    }
}
