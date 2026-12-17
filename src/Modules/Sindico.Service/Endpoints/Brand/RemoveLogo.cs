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

public sealed class RemoveLogo : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapDelete("/service/brand/logo", Handle).RequirePermission(Permissions.ContractWrite).WithTags("Service");

    /// <summary>
    ///     Takes the logo out of the report of the month.
    /// </summary>
    /// <remarks>
    ///     Only the manager changes it. The name, when there is one, stays.
    /// </remarks>
    private static async Task<IResult> Handle(AppDbContext db, TimeProvider clock, ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        var brand = await db.Set<ServiceBrand>().FirstOrDefaultAsync(ct);
        if (brand is null) return ServiceErrors.LogoNotFound.ToProblem(http);
        if (brand.RemoveLogo(session.UserId(), clock.GetUtcNow()) is { } error) return error.ToProblem(http);

        await db.SaveChangesAsync(ct);
        return Results.Ok(BrandResponse.From(brand));
    }
}
