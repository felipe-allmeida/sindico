using System.Security.Claims;
using Sindico.Common.Endpoints;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Identity.Infrastructure;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Endpoints.Me;

public sealed record ChangePasswordRequest(string? Current, string? Password);

public sealed class ChangePassword : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPut("/me/password", Handle).RequireAuthorization().WithTags("Me");

    /// <summary>
    ///     Creates the password of the user of the current session, or replaces the one they have.
    /// </summary>
    /// <remarks>
    ///     Only a session in a condo may do it. A person who already has a password must send the current one, so a
    ///     session left open cannot take the account; a person without one sends none and it is ignored. Wrong current
    ///     passwords count against the e-mail of the person, the same count as signing in with a password: the fifth
    ///     locks both for a while, even for the right password, and a right one or a change starts the count again.
    ///     The new password is kept exactly as typed.
    /// </remarks>
    private static async Task<IResult> Handle(
        ChangePasswordRequest request, ClaimsPrincipal session, AppDbContext db, TimeProvider clock, HttpContext http,
        CancellationToken ct)
    {
        if (!Guid.TryParse(session.FindFirstValue("sub"), out var userId)) return Results.Unauthorized();
        if (!Guid.TryParse(session.FindFirstValue(IdentityClaims.CondoId), out _)) return Results.Unauthorized();
        var user = await db.Set<User>().FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return Results.Unauthorized();

        var now = clock.GetUtcNow();
        var credential = await db.Set<PasswordCredential>().FirstOrDefaultAsync(c => c.UserId == userId, ct);
        var guard = await db.Set<PasswordLock>().FirstOrDefaultAsync(l => l.Email == user.Email, ct);
        if (guard is null)
        {
            guard = new PasswordLock(user.Email);
            db.Add(guard);
        }

        if (credential is not null)
        {
            if (guard.IsLocked(now)) return IdentityErrors.WrongPassword.ToProblem(http);
            if (!Passwords.Verify(credential.Hash, request.Current ?? ""))
            {
                guard.Fail(now);
                await db.SaveChangesAsync(ct);
                return IdentityErrors.WrongPassword.ToProblem(http);
            }
        }

        if (PasswordRules.Check(request.Password) is { } broken) return broken.ToProblem(http);

        var hash = Passwords.Hash(request.Password!);
        if (credential is null) db.Add(new PasswordCredential(userId, hash, now));
        else credential.Replace(hash, now);

        guard.Succeed();
        await db.SaveChangesAsync(ct);
        return Results.NoContent();
    }
}
