using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Service.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Service.Endpoints.Brand;

/// <param name="Name">The name of the company or of the professional manager; an empty one takes the name out.</param>
public sealed record RenameBrandRequest(string? Name);

public sealed class RenameBrand : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/service/brand", Handle).RequirePermission(Permissions.ContractWrite).WithTags("Service");

    /// <summary>
    ///     Changes the name of who provides the management service, shown in the report of the month.
    /// </summary>
    /// <remarks>
    ///     Only the manager changes it.
    /// </remarks>
    private static async Task<IResult> Handle(
        RenameBrandRequest request, AppDbContext db, TimeProvider clock, ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var brand = await db.Set<ServiceBrand>().FirstOrDefaultAsync(ct);
        if (brand is null) db.Add(brand = ServiceBrand.Create(session.UserId(), now));
        if (brand.Rename(request.Name, session.UserId(), now) is { } error) return error.ToProblem(http);

        await db.SaveChangesAsync(ct);
        return Results.Ok(BrandResponse.From(brand));
    }
}
