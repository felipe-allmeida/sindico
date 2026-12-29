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

/// <param name="LeadDays">The days of notice before the due date; 30 when left out.</param>
public sealed record CorrectObligationRequest(
    string? Title, string? Category, DateOnly? DueDate, int RecurrenceMonths, string? Notes, int? LeadDays = null);

public sealed class CorrectObligation : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/building/obligations/{id:guid}", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Corrects the title, the category, the due date, the repetition, the days of notice and the notes of an
    ///     obligation.
    /// </summary>
    /// <remarks>
    ///     <para>
    ///         The values are checked as when the obligation is added. A closed obligation is refused, and so is one
    ///         with no due date yet, which is dated by its own actions. The history is not touched: each record keeps
    ///         the due date it had and whether it was on time.
    ///     </para>
    ///     <para>
    ///         The reminders are queued again for the new due date and days of notice. The ones queued before are
    ///         dropped when their moment comes, since they no longer match the obligation. The change is kept in the
    ///         audit, as every change to an obligation is.
    ///     </para>
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid id, CorrectObligationRequest request, AppDbContext db, IJobQueue jobs, TimeProvider clock, ClaimsPrincipal session,
        HttpContext http, IStringLocalizer<CatalogItem> catalog, IMemberDirectory members, CancellationToken ct)
    {
        var obligation = await db.Set<Obligation>().FirstOrDefaultAsync(o => o.Id == id, ct);
        if (obligation is null) return ObligationErrors.ObligationNotFound.ToProblem(http);

        var (dueDate, leadDays) = (obligation.DueDate, obligation.LeadDays);
        var error = obligation.Correct(
            request.Title, request.Category, request.DueDate, request.RecurrenceMonths, request.Notes,
            request.LeadDays ?? Obligation.DefaultLeadDays);
        if (error is not null) return error.ToProblem(http);

        if (obligation.DueDate != dueDate || obligation.LeadDays != leadDays)
            ObligationReminders.Schedule(jobs, obligation, clock.GetUtcNow());
        await db.SaveChangesAsync(ct);
        var completions = await db.Set<ObligationCompletion>().AsNoTracking().Where(c => c.ObligationId == id).ToListAsync(ct);
        var details = await CompletionDetails.LoadAsync(db, members, session, completions, ct);
        return Results.Ok(ObligationResponse.From(obligation, completions, CondoCalendar.Today(clock), catalog, details));
    }
}
