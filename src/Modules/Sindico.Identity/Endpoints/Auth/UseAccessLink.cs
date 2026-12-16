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

public sealed record UseAccessLinkRequest(string? Token, string? Password, Guid? CondoId);

public sealed class UseAccessLink : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/auth/access-link", Handle).AllowAnonymous().WithTags("Auth");

    /// <summary>
    ///     Sets the password of the person of an access link and starts their session.
    /// </summary>
    /// <remarks>
    ///     A token never issued, an older link replaced by a new one, a used link, an expired link and a link of a person
    ///     who no longer belongs to the condo asked for, or to any, all get the same answer. The password replaces the one the person had, kept exactly as typed, and the wrong tries counted
    ///     against their e-mail start again. Nothing is saved and the link is not spent until a session is issued: a
    ///     password that breaks the rules and a person who still has to choose a condo keep the link. The session is
    ///     never the administrator's.
    /// </remarks>
    private static async Task<IResult> Handle(
        UseAccessLinkRequest request, AppDbContext db, ITokenIssuer tokens, IOptions<AdminOptions> admins, TimeProvider clock,
        HttpContext http, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(request.Token)) return IdentityErrors.InvalidLink.ToProblem(http);
        var now = clock.GetUtcNow();
        var hash = AccessLink.HashOf(request.Token);
        var link = await db.Set<AccessLink>().FirstOrDefaultAsync(l => l.TokenHash == hash, ct);
        if (link is null || !link.IsUsable(now)) return IdentityErrors.InvalidLink.ToProblem(http);

        if (PasswordRules.Check(request.Password) is { } broken) return broken.ToProblem(http);

        var user = await db.Set<User>().FirstAsync(u => u.Id == link.UserId, ct);
        var (response, mustChoose) = await SessionStart.ForAsync(user, user.Email, request.CondoId, db, tokens, admins.Value, http, ct, allowAdmin: false);
        if (mustChoose) return response;
        if (response is not Ok<SessionResponse>) return IdentityErrors.InvalidLink.ToProblem(http);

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
