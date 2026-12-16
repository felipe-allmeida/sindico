using System.Security.Claims;
using Sindico.Common.Endpoints;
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
    ///     A person who already has a password must send the current one, so a session left open cannot take the
    ///     account; a person without one sends none and it is ignored. The new password is kept exactly as typed.
    /// </remarks>
    private static async Task<IResult> Handle(
        ChangePasswordRequest request, ClaimsPrincipal session, AppDbContext db, TimeProvider clock, HttpContext http,
        CancellationToken ct)
    {
        if (!Guid.TryParse(session.FindFirstValue("sub"), out var userId)) return Results.Unauthorized();
        if (!await db.Set<User>().AnyAsync(u => u.Id == userId, ct)) return Results.Unauthorized();

        var credential = await db.Set<PasswordCredential>().FirstOrDefaultAsync(c => c.UserId == userId, ct);
        if (credential is not null && !Passwords.Verify(credential.Hash, request.Current ?? ""))
            return IdentityErrors.WrongPassword.ToProblem(http);
        if (PasswordRules.Check(request.Password) is { } broken) return broken.ToProblem(http);

        var now = clock.GetUtcNow();
        var hash = Passwords.Hash(request.Password!);
        if (credential is null) db.Add(new PasswordCredential(userId, hash, now));
        else credential.Replace(hash, now);

        await db.SaveChangesAsync(ct);
        return Results.NoContent();
    }
}
