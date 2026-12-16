using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Service.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Service.Endpoints.Brand;

public sealed class GetBrand : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/service/brand", Handle).RequirePermission(Permissions.ServiceRead).WithTags("Service");

    /// <summary>
    ///     Returns the name and the logo of who provides the management service.
    /// </summary>
    /// <remarks>
    ///     Open to every person of the condo, who reads the report. A condo that never registered one gets neither a
    ///     name nor a logo.
    /// </remarks>
    private static async Task<IResult> Handle(AppDbContext db, CancellationToken ct) =>
        Results.Ok(BrandResponse.From(await db.Set<ServiceBrand>().AsNoTracking().FirstOrDefaultAsync(ct)));
}
