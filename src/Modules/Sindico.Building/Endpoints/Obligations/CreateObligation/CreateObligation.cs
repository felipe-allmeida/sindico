using System.Security.Claims;
using Sindico.Building.Domain;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Sindico.Common.Time;

namespace Sindico.Building.Endpoints.Obligations.CreateObligation;

public sealed record CreateObligationRequest(string? Title, string? Category, DateOnly? DueDate, int RecurrenceMonths, string? Notes);

public sealed class CreateObligation : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/building/obligations", Handle).RequirePermission(Permissions.BuildingWrite).WithTags("Building");

    /// <summary>
    ///     Adds an obligation to the calendar of the building.
    /// </summary>
    private static async Task<IResult> Handle(
        CreateObligationRequest request, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, HttpContext http,
        CancellationToken ct)
    {
        var created = Obligation.Create(
            request.Title, request.Category, request.DueDate, request.RecurrenceMonths, request.Notes, session.UserId(), clock.GetUtcNow());
        if (!created.IsSuccess) return created.Error!.ToProblem(http);

        db.Add(created.Value!);
        await db.SaveChangesAsync(ct);
        return Results.Created(
            $"/building/obligations/{created.Value!.Id}", ObligationResponse.From(created.Value!, [], CondoCalendar.Today(clock)));
    }
}
