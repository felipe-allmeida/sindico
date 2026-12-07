using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Units.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Units.Endpoints.Dashboard.GetDashboard;

public sealed record DashboardResponse(int Units, int UnitsWithoutResident, int Residents);

public sealed class GetDashboard : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/dashboard", Handle).RequirePermission(Permissions.UnitsRead).WithTags("Dashboard");

    private static async Task<IResult> Handle(AppDbContext db, CancellationToken ct)
    {
        var units = await db.Set<Unit>().CountAsync(ct);
        var occupied = await db.Set<Occupancy>().Select(o => o.UnitId).Distinct().CountAsync(ct);
        var residents = await db.Set<Occupancy>().Select(o => o.UserId).Distinct().CountAsync(ct);
        return Results.Ok(new DashboardResponse(units, units - occupied, residents));
    }
}
