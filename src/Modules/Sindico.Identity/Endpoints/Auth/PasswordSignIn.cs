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
    ///     answer. Every try is counted against the e-mail, known or not, before the password is checked, so tries sent
    ///     at the same time cannot get more than <see cref="PasswordLock.MaxFailures" /> passwords checked. The fifth
    ///     locks the e-mail for a while, even for the right password, and a right password starts the count again.
    ///     Choosing a condo is not a failure, because the password was right. The person and the password are read by
    ///     one query and a hash is checked whether the e-mail is known or not. The session is never the
    ///     administrator's, who signs in with Google or a code; nobody is created by signing in.
    ///     A password longer than <see cref="PasswordRules.MaxLength" /> can never be right, so it gets the same answer
    ///     before anything is counted or hashed, and a long text cannot make the server spend time on the hash.
    /// </remarks>
    private static async Task<IResult> Handle(
        PasswordSignInRequest request, AppDbContext db, ITokenIssuer tokens, IOptions<AdminOptions> admins, TimeProvider clock,
        HttpContext http, CancellationToken ct)
    {
        if (request.Email is null || !EmailAddress.LooksValid(request.Email) || string.IsNullOrEmpty(request.Password)
            || request.Password.Length > PasswordRules.MaxLength)
            return IdentityErrors.InvalidPassword.ToProblem(http);

        var address = EmailAddress.Normalize(request.Email);
        if (!await PasswordLocks.TryChargeAsync(db, address, clock.GetUtcNow(), ct)) return IdentityErrors.InvalidPassword.ToProblem(http);

        var found = await (
            from u in db.Set<User>()
            where u.Email == address
            join c in db.Set<PasswordCredential>() on u.Id equals c.UserId into credentials
            from c in credentials.DefaultIfEmpty()
            select new { User = u, Credential = c }).FirstOrDefaultAsync(ct);
        var right = found?.Credential is { } credential
            ? Passwords.Verify(credential.Hash, request.Password)
            : Passwords.VerifyNothing(request.Password);
        if (found is null || !right) return IdentityErrors.InvalidPassword.ToProblem(http);

        await PasswordLocks.ResetAsync(db, address, CancellationToken.None);
        var (response, _) = await SessionStart.ForAsync(found.User, address, request.CondoId, db, tokens, admins.Value, http, ct, allowAdmin: false);
        await db.SaveChangesAsync(ct);
        return response;
    }
}
