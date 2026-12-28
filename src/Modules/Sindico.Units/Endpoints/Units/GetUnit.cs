using Sindico.Common.Audit;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Units.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Units.Endpoints.Units;

/// <summary>
///     Represents a person of a unit with the contacts the team uses.
/// </summary>
/// <param name="LivesHere">Whether the person lives in the unit (<see cref="Residence.LivesHere" />).</param>
/// <param name="Role">The role of the person in the condo, by its name.</param>
public sealed record UnitPersonResponse(Guid UserId, string Name, string Kind, bool LivesHere, string? Phone, string Email, string Role);

public sealed record UnitDetailsResponse(Guid Id, string Part, string Block, string Number, IReadOnlyList<UnitPersonResponse> People);

public sealed class GetUnit : IEndpoint
{
    /// <summary>
    ///     The fields of each person that the unit carries, as written to the access log.
    /// </summary>
    public static readonly IReadOnlyCollection<string> Fields = [AccessRecords.Name, AccessRecords.Email, AccessRecords.Phone, AccessRecords.Unit];

    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/units/{unitId:guid}", Handle)
            .RequirePermission(Permissions.UnitsRead).RequirePermission(Permissions.MembersRead).WithTags("Units");

    /// <summary>
    ///     Returns one unit with its people and their contacts, and records that they were read.
    /// </summary>
    private static async Task<IResult> Handle(Guid unitId, AppDbContext db, IMemberContacts contacts, IAccessLog log, HttpContext http, CancellationToken ct)
    {
        var unit = await db.Set<Unit>().AsNoTracking().FirstOrDefaultAsync(u => u.Id == unitId, ct);
        if (unit is null) return UnitErrors.NotFound.ToProblem(http);

        var links = await db.Set<Occupancy>().AsNoTracking().Where(o => o.UnitId == unitId).OrderBy(o => o.CreatedAt).ThenBy(o => o.Id).ToListAsync(ct);
        var people = await contacts.OfAsync([.. links.Select(o => o.UserId)], ct);

        await log.RecordListAsync(AccessRecords.UnitPeople, people.Keys, Fields, ct);
        return Results.Ok(new UnitDetailsResponse(unit.Id, unit.Part, unit.Block, unit.Number, UnitPeopleList.Of(links, people,
            p => new UnitPersonResponse(p.Contact.UserId, p.Contact.Name, p.Kind.ToString(), p.LivesHere, p.Contact.Phone, p.Contact.Email, p.Contact.Role))));
    }
}
