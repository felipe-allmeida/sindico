using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Units.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Units.Endpoints.Units.AssignResident;

public sealed record AssignResidentRequest(string? Kind);

public sealed class AssignResident : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/units/{unitId:guid}/residents/{userId:guid}", Handle)
            .RequirePermission(Permissions.UnitsWrite).WithTags("Units");

    private static async Task<IResult> Handle(
        Guid unitId, Guid userId, AssignResidentRequest request, AppDbContext db, IMemberDirectory members,
        TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        if (!Enum.TryParse<ResidentKind>(request.Kind, ignoreCase: false, out var kind) || !Enum.IsDefined(kind))
            return UnitErrors.InvalidKind.ToProblem(http);
        if (!await db.Set<Unit>().AnyAsync(u => u.Id == unitId, ct)) return UnitErrors.NotFound.ToProblem(http);
        if (!await members.IsMemberAsync(userId, ct)) return UnitErrors.PersonNotFound.ToProblem(http);

        var occupancy = await db.Set<Occupancy>().FirstOrDefaultAsync(o => o.UnitId == unitId && o.UserId == userId, ct);
        if (occupancy is null) db.Add(new Occupancy(unitId, userId, kind, clock.GetUtcNow()));
        else occupancy.ChangeKind(kind);

        await db.SaveChangesAsync(ct);
        return Results.NoContent();
    }
}
