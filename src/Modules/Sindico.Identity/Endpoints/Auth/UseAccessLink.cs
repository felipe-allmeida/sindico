using Sindico.Common.Endpoints;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Identity.Infrastructure;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Sindico.Identity.Endpoints.Auth;

/// <summary>
///     Represents the use of an access link: its token, the new password and, for a person of several condos, the
///     condo to open.
/// </summary>
public sealed record UseAccessLinkRequest(string? Token, string? Password, Guid? CondoId);

public sealed class UseAccessLink : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/auth/access-link", Handle).AllowAnonymous().WithTags("Auth");

    /// <summary>
    ///     Sets the password of the person of an access link and starts their session.
    /// </summary>
    /// <remarks>
    ///     A token never issued, an older link replaced by a new one, a used link, an expired link, the link of a
    ///     person who no longer exists and the link of an administrator e-mail all get the same answer. A person of
    ///     several condos who did not choose one gets the list of their condos and sends the same token again with the
    ///     chosen one. The password replaces the one the person had, kept exactly as typed, and the wrong tries counted
    ///     against their e-mail start again. Nothing is saved and the link is not spent until a session is issued: a
    ///     password that breaks the rules, a missing choice of condo or a condo the person is not of keeps the link.
    ///     The session is never the administrator's.
    /// </remarks>
    private static async Task<IResult> Handle(
        UseAccessLinkRequest request, AppDbContext db, ITokenIssuer tokens, IOptions<AdminOptions> admins, TimeProvider clock,
        HttpContext http, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var found = await ReadAccessLink.FindAsync(request.Token, db, admins.Value, now, ct);
        if (found is null) return IdentityErrors.InvalidLink.ToProblem(http);
        var (link, user) = found.Value;

        if (PasswordRules.Check(request.Password) is { } broken) return broken.ToProblem(http);

        var (response, _) = await SessionStart.ForAsync(user, user.Email, request.CondoId, db, tokens, admins.Value, http, ct, allowAdmin: false);
        if (response is not Ok<SessionResponse>) return response;

        var credential = await db.Set<PasswordCredential>().FirstOrDefaultAsync(c => c.UserId == user.Id, ct);
        var password = Passwords.Hash(request.Password!);
        if (credential is null) db.Add(new PasswordCredential(user.Id, password, now));
        else credential.Replace(password, now);

        var guard = await db.Set<PasswordLock>().FirstOrDefaultAsync(l => l.Email == user.Email, ct);
        guard?.Succeed();
        link.Use(now);
        await db.SaveChangesAsync(ct);
        return response;
    }
}
