using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Service;
using Sindico.Finance.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Finance.Endpoints.Procurements.CreateProcurement;

public sealed record CreateProcurementRequest(string? Title, string? Description);

public sealed class CreateProcurement : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/finance/procurements", Handle).RequirePermission(Permissions.FinanceWrite).WithTags("Finance");

    /// <summary>
    ///     Opens a hiring, to which the quotes are added afterwards.
    /// </summary>
    private static async Task<IResult> Handle(
        CreateProcurementRequest request, AppDbContext db, IServiceTerms contract, TimeProvider clock, ClaimsPrincipal session, HttpContext http,
        CancellationToken ct)
    {
        var created = Procurement.Create(request.Title, request.Description, session.UserId(), clock.GetUtcNow());
        if (!created.IsSuccess) return created.Error!.ToProblem(http);

        db.Add(created.Value!);
        await db.SaveChangesAsync(ct);
        return Results.Created($"/finance/procurements/{created.Value!.Id}", ProcurementResponse.From(created.Value!, [], (await contract.CurrentAsync(ct)).RequiredQuotes));
    }
}
