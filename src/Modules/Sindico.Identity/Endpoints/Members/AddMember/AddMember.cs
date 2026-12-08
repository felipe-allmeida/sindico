using Sindico.Common.Results;
using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Common.Tenancy;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Endpoints.Members.AddMember;

public sealed record AddMemberRequest(string? Name, string? Email, string? Role, string? Phone = null);
public sealed record AddMemberResponse(Guid UserId, string Role);

public sealed class AddMember : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/members", Handle).RequirePermission(Permissions.MembersManage).WithTags("Members");

    /// <summary>
    ///     Adds a person to the condo of the session, or changes the role of a person who is already in it.
    /// </summary>
    /// <remarks>
    ///     A person is identified by the e-mail. The name of a person who already has an account is kept, because
    ///     the account may belong to other condos too. The phone belongs to the person in this condo only: a phone
    ///     that is not sent stays as it is, and an empty one is cleared.
    /// </remarks>
    private static async Task<IResult> Handle(
        AddMemberRequest request, AppDbContext db, ITenantContext tenant, TimeProvider clock,
        ClaimsPrincipal session, HttpContext http, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Name)) return IdentityErrors.NameRequired.ToProblem(http);
        if (!EmailAddress.LooksValid(request.Email)) return IdentityErrors.InvalidEmail.ToProblem(http);
        if (!EnumName.TryParse<Role>(request.Role, out var role))
            return IdentityErrors.InvalidRole.ToProblem(http);

        var actorRole = Enum.Parse<Role>(session.FindFirstValue(IdentityClaims.Role)!);
        if (!RolePermissions.CanGrant(actorRole, role)) return IdentityErrors.RoleNotAllowed.ToProblem(http);
        if (!string.IsNullOrWhiteSpace(request.Phone) && Phone.Normalize(request.Phone) is null)
            return IdentityErrors.InvalidPhone.ToProblem(http);

        var now = clock.GetUtcNow();
        var address = EmailAddress.Normalize(request.Email!);
        var user = await db.Set<User>().FirstOrDefaultAsync(u => u.Email == address, ct);
        if (user is null)
        {
            user = new User(address, request.Name, now);
            db.Add(user);
        }

        var membership = await db.Set<Membership>().FirstOrDefaultAsync(m => m.UserId == user.Id, ct);
        if (membership is null)
        {
            membership = new Membership(tenant.CondoId!.Value, user.Id, role, now);
            db.Add(membership);
        }
        else if (membership.Role != role)
        {
            if (user.Id.ToString() == session.FindFirstValue("sub")) return IdentityErrors.OwnRole.ToProblem(http);
            if (!RolePermissions.CanGrant(actorRole, membership.Role)) return IdentityErrors.RoleNotAllowed.ToProblem(http);
            membership.ChangeRole(role);
        }

        if (request.Phone is not null)
        {
            var key = Phone.Key(request.Phone);
            if (key is not null && await db.Set<Membership>().AnyAsync(m => m.PhoneKey == key && m.UserId != user.Id, ct))
                return IdentityErrors.PhoneTaken.ToProblem(http);
            membership.SetPhone(request.Phone);
        }

        await db.SaveChangesAsync(ct);
        return Results.Ok(new AddMemberResponse(user.Id, role.ToString()));
    }
}
