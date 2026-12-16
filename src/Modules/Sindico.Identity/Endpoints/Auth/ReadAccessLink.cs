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
    ///     A token never issued, an older link replaced by a new one, a used link, an expired link and the link of a
    ///     person who no longer belongs only to the condo of the link all get the same answer. Reading does not spend
    ///     the link.
    /// </remarks>
    private static async Task<IResult> Handle(
        ReadAccessLinkRequest request, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        var found = await FindAsync(request.Token, db, clock.GetUtcNow(), ct);
        return found is { } f ? Results.Ok(new AccessLinkPersonResponse(f.User.Email)) : IdentityErrors.InvalidLink.ToProblem(http);
    }

    /// <summary>
    ///     Returns the access link of a token, with its person, when the link can still be used.
    /// </summary>
    /// <remarks>
    ///     The link is valid only while its person belongs to the condo of the link and to no other: the rule checked
    ///     when the link was issued is checked again, because the person may have joined another condo since, and the
    ///     password would open that condo too. The link comes back tracked, so it can be spent.
    /// </remarks>
    /// <param name="token">The token as received.</param>
    /// <param name="db">The database.</param>
    /// <param name="now">The current time.</param>
    /// <param name="ct">The token to cancel the operation.</param>
    /// <returns>The link and its person, or <see langword="null" /> when the link is not valid.</returns>
    internal static async Task<(AccessLink Link, User User)?> FindAsync(string? token, AppDbContext db, DateTimeOffset now, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(token)) return null;
        var hash = AccessLink.HashOf(token);
        var link = await db.Set<AccessLink>().FirstOrDefaultAsync(l => l.TokenHash == hash, ct);
        if (link is null || !link.IsUsable(now)) return null;

        var user = await db.Set<User>().FirstOrDefaultAsync(u => u.Id == link.UserId, ct);
        if (user is null) return null;

        var condos = await SessionStart.CondosOfAsync(user.Id, db, ct);
        return condos is [var only] && only.Id == link.CondoId ? (link, user) : null;
    }
}
