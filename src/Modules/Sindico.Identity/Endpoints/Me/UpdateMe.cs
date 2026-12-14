using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Common.Results;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Endpoints.Me;

public sealed record UpdateMeRequest(string? Name, string? Phone);

/// <summary>
///     Represents the personal data of the user of the current session after a change.
/// </summary>
/// <param name="Phone">The phone in the condo of the session, as digits with the country code, or <see langword="null" />.</param>
public sealed record UpdateMeResponse(string Name, string Email, string? Phone);

public sealed class UpdateMe : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/me", Handle).RequireAuthorization().WithTags("Me");

    /// <summary>
    ///     Changes the name and the phone of the user of the current session.
    /// </summary>
    /// <remarks>
    ///     The name is the same in every condo of the person; the phone belongs to the condo of the session only. A
    ///     phone that is not sent, or is empty, is cleared. The e-mail does not change here, because it is how the
    ///     person signs in.
    /// </remarks>
    private static async Task<IResult> Handle(
        UpdateMeRequest request, ClaimsPrincipal session, AppDbContext db, HttpContext http, CancellationToken ct)
    {
        if (!Guid.TryParse(session.FindFirstValue("sub"), out var userId)) return Results.Unauthorized();
        var user = await db.Set<User>().FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return Results.Unauthorized();

        if (user.Rename(request.Name) is { } nameError) return nameError.ToProblem(http);

        var phone = string.IsNullOrWhiteSpace(request.Phone) ? null : request.Phone;
        if (phone is not null && Phone.Key(phone) is null) return IdentityErrors.InvalidPhone.ToProblem(http);

        var membership = await db.Set<Membership>().FirstOrDefaultAsync(m => m.UserId == userId, ct);
        if (membership is null)
        {
            if (phone is not null) return IdentityErrors.PhoneNeedsMembership.ToProblem(http);
        }
        else
        {
            var key = Phone.StoredKey(phone);
            if (key is not null && await db.Set<Membership>().AnyAsync(m => m.PhoneKey == key && m.UserId != userId, ct))
                return IdentityErrors.PhoneTaken.ToProblem(http);
            membership.SetPhone(phone);
        }

        await db.SaveChangesAsync(ct);
        return Results.Ok(new UpdateMeResponse(user.Name, user.Email, membership?.Phone));
    }
}
