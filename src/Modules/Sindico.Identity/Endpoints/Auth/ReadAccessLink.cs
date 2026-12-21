using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Sindico.Identity.Endpoints.Auth;

public sealed record ReadAccessLinkRequest(string? Token);

/// <summary>
///     Represents the person an access link is for.
/// </summary>
public sealed record AccessLinkPersonResponse(string Email);

public sealed class ReadAccessLink : IEndpoint
{
    /// <summary>
    ///     How many readings of access links one client address may try.
    /// </summary>
    public static readonly AttemptLimit PerAddress = new("access-link-read:address", 30, TimeSpan.FromMinutes(15));

    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/auth/access-link/read", Handle).AllowAnonymous().WithTags("Auth").LimitAttemptsByAddress(PerAddress);

    /// <summary>
    ///     Returns the e-mail of the person an access link is for, so the page where they create the password shows it.
    /// </summary>
    /// <remarks>
    ///     A token never issued, an older link replaced by a new one, a used link, an expired link, the link of a
    ///     person who no longer exists and the link of an administrator e-mail all get the same answer. Reading does
    ///     not spend the link.
    ///     Beyond <see cref="PerAddress" /> the attempt is refused with 429 before anything is checked.
    /// </remarks>
    private static async Task<IResult> Handle(
        ReadAccessLinkRequest request, AppDbContext db, IOptions<AdminOptions> admins, TimeProvider clock, HttpContext http,
        CancellationToken ct)
    {
        var found = await FindAsync(request.Token, db, admins.Value, clock.GetUtcNow(), ct);
        return found is { } f ? Results.Ok(new AccessLinkPersonResponse(f.User.Email)) : IdentityErrors.InvalidLink.ToProblem(http);
    }

    /// <summary>
    ///     Returns the access link of a token, with its person, when the link can still be used.
    /// </summary>
    /// <remarks>
    ///     An administrator e-mail never has a usable link, so a password set through a link never belongs to an
    ///     administrator. The answer holds only at the time of the query: <see cref="UseAccessLink" /> checks again
    ///     when it spends the link.
    /// </remarks>
    /// <param name="token">The token as received.</param>
    /// <param name="db">The database.</param>
    /// <param name="admins">The administrators named in the configuration.</param>
    /// <param name="now">The current time.</param>
    /// <param name="ct">The token to cancel the operation.</param>
    /// <returns>The link and its person, or <see langword="null" /> when the link is not valid.</returns>
    internal static async Task<(AccessLink Link, User User)?> FindAsync(
        string? token, AppDbContext db, AdminOptions admins, DateTimeOffset now, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(token)) return null;
        var hash = AccessLink.HashOf(token);
        var link = await db.Set<AccessLink>().FirstOrDefaultAsync(l => l.TokenHash == hash, ct);
        if (link is null || !link.IsUsable(now)) return null;

        var user = await db.Set<User>().FirstOrDefaultAsync(u => u.Id == link.UserId, ct);
        return user is null || admins.Includes(user.Email) ? null : (link, user);
    }
}
