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
public sealed record CreateObligationRequest(
    string? Title, string? Category, DateOnly? DueDate, int RecurrenceMonths, string? Notes, int? LeadDays = null);

public sealed class CreateObligation : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/building/obligations", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Adds an obligation to the calendar of the building.
    /// </summary>
    private static async Task<IResult> Handle(
        CreateObligationRequest request, AppDbContext db, IJobQueue jobs, TimeProvider clock, ClaimsPrincipal session, HttpContext http,
        IStringLocalizer<CatalogItem> catalog, CancellationToken ct)
    {
        var created = Obligation.Create(
            request.Title, request.Category, request.DueDate, request.RecurrenceMonths, request.Notes, session.UserId(), clock.GetUtcNow(),
            request.LeadDays ?? Obligation.DefaultLeadDays);
        if (!created.IsSuccess) return created.Error!.ToProblem(http);

        db.Add(created.Value!);
        ObligationReminders.Schedule(jobs, created.Value!, clock.GetUtcNow());
        await db.SaveChangesAsync(ct);
        return Results.Created(
            $"/building/obligations/{created.Value!.Id}", ObligationResponse.From(created.Value!, [], CondoCalendar.Today(clock), catalog));
    }
}
