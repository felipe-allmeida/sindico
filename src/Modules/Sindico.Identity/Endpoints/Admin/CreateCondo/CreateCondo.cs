using Sindico.Common.Endpoints;
using Sindico.Identity.Infrastructure;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Identity.Endpoints.Admin.CreateCondo;

public sealed record CreateCondoRequest(string? CondoName, string? ManagerName, string? ManagerEmail);
public sealed record CreateCondoResponse(Guid CondoId, Guid ManagerUserId);

/// <summary>
///     Lets the administrator create a condo together with its manager.
/// </summary>
public sealed class CreateCondo : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/admin/condos", Handle).RequireAdmin().WithTags("Admin");

    /// <summary>
    ///     Creates the condo; the manager signs in afterwards with the code sent to the given e-mail.
    /// </summary>
    private static async Task<IResult> Handle(
        CreateCondoRequest request, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var (error, condo, manager) = await CondoRegistration.CreateAsync(
            db, request.CondoName, request.ManagerName, request.ManagerEmail, clock.GetUtcNow(), ct);
        return error is not null
            ? error.ToProblem(http)
            : Results.Created($"/admin/condos/{condo!.Id}", new CreateCondoResponse(condo.Id, manager!.Id));
    }
}
