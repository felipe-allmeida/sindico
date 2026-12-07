using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Service.Endpoints.Contract.GetContract;

public sealed class GetContract : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/service/contract", Handle).RequirePermission(Permissions.ServiceRead).WithTags("Service");

    /// <summary>
    ///     Returns what the management service promised to the condo.
    /// </summary>
    /// <remarks>
    ///     Open to every person of the condo. A condo whose contract was never changed gets the default terms. The
    ///     written commitments come with how the manager marked them in the month, which defaults to the current one.
    /// </remarks>
    private static async Task<IResult> Handle(string? month, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        if (ContractReader.MonthOf(month, clock) is not { } first) return ServiceErrors.InvalidMonth.ToProblem(http);
        return Results.Ok(await ContractReader.ReadAsync(db, first, ct));
    }
}
