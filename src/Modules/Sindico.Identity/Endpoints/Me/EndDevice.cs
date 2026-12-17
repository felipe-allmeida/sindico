using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Endpoints.Me;

public sealed class EndDevice : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapDelete("/me/devices/{id:guid}", Handle).RequireAuthorization().WithTags("Me");

    /// <summary>
    ///     Ends a device on which the person of the session stays signed in, so it asks for a code again.
    /// </summary>
    /// <remarks>
    ///     Only the devices of the person, in the condo of the session, are reached; any other answers as one that does
    ///     not exist. The session the device holds now goes on until its usual end.
    /// </remarks>
    private static async Task<IResult> Handle(
        Guid id, ClaimsPrincipal session, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        if (!Guid.TryParse(session.FindFirstValue("sub"), out var userId)) return Results.Unauthorized();
        var device = await db.Set<RememberedDevice>().FirstOrDefaultAsync(d => d.Id == id && d.UserId == userId, ct);
        if (device is null) return IdentityErrors.DeviceNotFound.ToProblem(http);

        device.End(clock.GetUtcNow());
        await db.SaveChangesAsync(ct);
        return Results.NoContent();
    }
}
