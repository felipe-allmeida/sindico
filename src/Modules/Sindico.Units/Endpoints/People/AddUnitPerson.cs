using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Sindico.Common.Results;
using Sindico.Common.Endpoints;
using Sindico.Common.Import;
using Sindico.Common.Security;
using Sindico.Persistence;
using Sindico.Units.Domain;

namespace Sindico.Units.Endpoints.People;

public sealed record AddUnitPersonRequest(string? Name, string? Email, string? Phone, string? Kind);

/// <summary>
///     Represents the person a unit received.
/// </summary>
/// <param name="Added">Whether the person was not in the condo before.</param>
public sealed record AddUnitPersonResponse(Guid UserId, bool Added);

public sealed class AddUnitPerson : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/units/{unitId:guid}/people", Handle)
            .RequirePermission(Permissions.UnitsWrite).RequirePermission(Permissions.MembersManage).WithTags("Units");

    /// <summary>
    ///     Registers a person in the condo of the session and links them to a unit, in one database operation.
    /// </summary>
    /// <remarks>
    ///     A person is identified by the e-mail: when it already belongs to someone of the condo, that person is
    ///     linked and keeps the name, the role and the phone, so no second account is made. A new person always
    ///     enters as a resident. A phone another person of the condo uses is refused. Asks for
    ///     <see cref="Permissions.UnitsWrite" /> and <see cref="Permissions.MembersManage" /> together.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid unitId, AddUnitPersonRequest request, AppDbContext db, IResidentRegistry registry, TimeProvider clock,
        HttpContext http, CancellationToken ct)
    {
        if (!EnumName.TryParse<ResidentKind>(request.Kind, out var kind)) return UnitErrors.InvalidKind.ToProblem(http);
        var name = (request.Name ?? "").Trim();
        if (name.Length == 0) return UnitErrors.PersonNameRequired.ToProblem(http);
        if (registry.EmailOf(request.Email) is not { } email) return UnitErrors.PersonEmailInvalid.ToProblem(http);

        var phone = string.IsNullOrWhiteSpace(request.Phone) ? null : request.Phone;
        if (phone is not null)
        {
            if (registry.PhoneKeyOf(phone) is not { } key) return UnitErrors.PersonPhoneInvalid.ToProblem(http);
            var known = await registry.KnownAsync(ct);
            if (known.ByPhoneKey.TryGetValue(key, out var owner) && !(known.ByEmail.TryGetValue(email, out var same) && same == owner))
                return UnitErrors.PersonPhoneTaken.ToProblem(http);
        }

        if (!await db.Set<Unit>().AnyAsync(u => u.Id == unitId, ct)) return UnitErrors.NotFound.ToProblem(http);

        var person = (await registry.RegisterAsync([new ResidentEntry(name, email, phone)], ct))[email];
        var occupancy = person.Added ? null : await db.Set<Occupancy>().FirstOrDefaultAsync(o => o.UnitId == unitId && o.UserId == person.UserId, ct);
        if (occupancy is null) db.Add(new Occupancy(unitId, person.UserId, kind, clock.GetUtcNow()));
        else occupancy.ChangeKind(kind);

        await db.SaveChangesAsync(ct);
        return Results.Ok(new AddUnitPersonResponse(person.UserId, person.Added));
    }
}
