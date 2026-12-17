using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Endpoints.Me;

/// <summary>
///     Represents a device on which the person stays signed in.
/// </summary>
/// <param name="Name">How the site described the device, or an empty text.</param>
/// <param name="CreatedAt">When the device was remembered.</param>
/// <param name="LastUsedAt">When the device last signed in or renewed its session.</param>
/// <param name="ExpiresAt">When the device stops being remembered.</param>
public sealed record DeviceResponse(Guid Id, string Name, DateTimeOffset CreatedAt, DateTimeOffset LastUsedAt, DateTimeOffset ExpiresAt);

public sealed class ListDevices : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapGet("/me/devices", Handle).RequireAuthorization().WithTags("Me");

    /// <summary>
    ///     Returns the devices on which the person of the session stays signed in to the condo of the session, the one
    ///     used last first.
    /// </summary>
    /// <remarks>
    ///     Ended devices and devices whose time ran out are left out.
    /// </remarks>
    private static async Task<IResult> Handle(ClaimsPrincipal session, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (!Guid.TryParse(session.FindFirstValue("sub"), out var userId)) return Results.Unauthorized();
        var now = clock.GetUtcNow();
        var devices = await db.Set<RememberedDevice>()
            .Where(d => d.UserId == userId && d.EndedAt == null && d.ExpiresAt > now)
            .OrderByDescending(d => d.LastUsedAt).ThenBy(d => d.Id)
            .Select(d => new DeviceResponse(d.Id, d.Name, d.CreatedAt, d.LastUsedAt, d.ExpiresAt))
            .ToListAsync(ct);
        return Results.Ok(devices);
    }
}
