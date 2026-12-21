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
    ///     The new password is kept exactly as typed. A password taken away when the e-mail changed has no current one: a
    ///     session started after that creates another, and one from before is refused, because it proved the old e-mail.
    /// </remarks>
    private static async Task<IResult> Handle(
        ChangePasswordRequest request, ClaimsPrincipal session, AppDbContext db, ITokenIssuer tokens, TimeProvider clock, HttpContext http,
        CancellationToken ct)
    {
        if (!Guid.TryParse(session.FindFirstValue("sub"), out var userId)) return Results.Unauthorized();
        if (!Guid.TryParse(session.FindFirstValue(IdentityClaims.CondoId), out _)) return Results.Unauthorized();
        var user = await db.Set<User>().FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return Results.Unauthorized();

        var now = clock.GetUtcNow();
        var credential = await db.Set<PasswordCredential>().FirstOrDefaultAsync(c => c.UserId == userId, ct);
        if (credential is { IsUsable: false } && !credential.CanCreateFrom(tokens.SignedInAt(session)))
            return IdentityErrors.SignInAgainForPassword.ToProblem(http);
        if (credential is { IsUsable: true })
        {
            if (!await PasswordLocks.TryChargeAsync(db, user.Email, now, ct)) return IdentityErrors.WrongPassword.ToProblem(http);
            if (!Passwords.Verify(credential.Hash, request.Current ?? "")) return IdentityErrors.WrongPassword.ToProblem(http);
            await PasswordLocks.ResetAsync(db, user.Email, CancellationToken.None);
        }

        if (PasswordRules.Check(request.Password) is { } broken) return broken.ToProblem(http);

        var hash = Passwords.Hash(request.Password!);
        var hadPassword = credential is { IsUsable: true };

        // The hash takes a while. The password is checked again with the person's row held, so one taken away meanwhile,
        // with the e-mail, does not come back; and a device remembered meanwhile also came before the new password.
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await UserRows.HoldAsync(db, user.Email, ct);
        var nowStored = await db.Set<PasswordCredential>().AsNoTracking().FirstOrDefaultAsync(c => c.UserId == userId, ct);
        if (nowStored?.SetAt != credential?.SetAt || nowStored?.Hash != credential?.Hash)
            return (nowStored is { IsUsable: false } ? IdentityErrors.SignInAgainForPassword : IdentityErrors.WrongPassword).ToProblem(http);
        if (credential is null) db.Add(new PasswordCredential(userId, hash, clock.GetUtcNow()));
        else credential.Replace(hash, clock.GetUtcNow());

        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        if (!hadPassword) await PasswordLocks.ResetAsync(db, user.Email, CancellationToken.None);
        return Results.NoContent();
    }
}
