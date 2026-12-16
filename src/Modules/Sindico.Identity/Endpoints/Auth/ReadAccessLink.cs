using Sindico.Common.Endpoints;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Endpoints.Auth;

public sealed record ReadAccessLinkRequest(string? Token);

/// <summary>
///     Represents the person an access link is for.
/// </summary>
public sealed record AccessLinkPersonResponse(string Email);

public sealed class ReadAccessLink : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/auth/access-link/read", Handle).AllowAnonymous().WithTags("Auth");

    /// <summary>
    ///     Returns the e-mail of the person an access link is for, so the page where they create the password shows it.
    /// </summary>
    /// <remarks>
    ///     A token never issued, an older link replaced by a new one, a used link and an expired link all get the same
    ///     answer. Reading does not spend the link.
    /// </remarks>
    private static async Task<IResult> Handle(
        ReadAccessLinkRequest request, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(request.Token)) return IdentityErrors.InvalidLink.ToProblem(http);
        var hash = AccessLink.HashOf(request.Token);
        var link = await db.Set<AccessLink>().AsNoTracking().FirstOrDefaultAsync(l => l.TokenHash == hash, ct);
        if (link is null || !link.IsUsable(clock.GetUtcNow())) return IdentityErrors.InvalidLink.ToProblem(http);

        var email = await db.Set<User>().Where(u => u.Id == link.UserId).Select(u => u.Email).FirstAsync(ct);
        return Results.Ok(new AccessLinkPersonResponse(email));
    }
}
