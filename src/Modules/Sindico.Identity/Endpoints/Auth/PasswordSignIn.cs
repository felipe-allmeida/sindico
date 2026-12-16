using Sindico.Common.Endpoints;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Identity.Infrastructure;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Sindico.Identity.Endpoints.Auth;

public sealed record PasswordSignInRequest(string? Email, string? Password, Guid? CondoId);

public sealed class PasswordSignIn : IEndpoint
{
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/auth/password", Handle).AllowAnonymous().WithTags("Auth");

    /// <summary>
    ///     Starts the session of a person who signed in with an e-mail and a password.
    /// </summary>
    /// <remarks>
    ///     An unknown e-mail, a person without a password, a wrong password and a locked e-mail all get the same
    ///     answer. Wrong passwords are counted per e-mail, known or not, and the fifth locks it for a while, even for
    ///     the right password. Choosing a condo is not a failure: the count only moves when the password is checked
    ///     against a hash. The session is never the administrator's, who signs in with Google or a code; nobody is
    ///     created by signing in.
    /// </remarks>
    private static async Task<IResult> Handle(
        PasswordSignInRequest request, AppDbContext db, ITokenIssuer tokens, IOptions<AdminOptions> admins, TimeProvider clock,
        HttpContext http, CancellationToken ct)
    {
        if (request.Email is null || !EmailAddress.LooksValid(request.Email) || string.IsNullOrEmpty(request.Password))
            return IdentityErrors.InvalidPassword.ToProblem(http);

        var address = EmailAddress.Normalize(request.Email);
        var now = clock.GetUtcNow();
        var guard = await db.Set<PasswordLock>().FirstOrDefaultAsync(l => l.Email == address, ct);
        if (guard is null)
        {
            guard = new PasswordLock(address);
            db.Add(guard);
        }
        if (guard.IsLocked(now)) return IdentityErrors.InvalidPassword.ToProblem(http);

        var user = await db.Set<User>().FirstOrDefaultAsync(u => u.Email == address, ct);
        var credential = user is null ? null : await db.Set<PasswordCredential>().FirstOrDefaultAsync(c => c.UserId == user.Id, ct);
        var right = credential is null ? Passwords.VerifyNothing(request.Password) : Passwords.Verify(credential.Hash, request.Password);
        if (user is null || !right)
        {
            guard.Fail(now);
            await db.SaveChangesAsync(ct);
            return IdentityErrors.InvalidPassword.ToProblem(http);
        }

        guard.Succeed();
        var (response, _) = await SessionStart.ForAsync(user, address, request.CondoId, db, tokens, admins.Value, http, ct, allowAdmin: false);
        await db.SaveChangesAsync(ct);
        return response;
    }
}
