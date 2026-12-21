using System.Data.Common;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Identity.Infrastructure;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Sindico.Identity.Endpoints.Auth;

/// <summary>
///     Represents the use of an access link: its token, the new password and, for a person of several condos, the
///     condo to open.
/// </summary>
public sealed record UseAccessLinkRequest(string? Token, string? Password, Guid? CondoId);

public sealed class UseAccessLink : IEndpoint
{
    /// <summary>
    ///     How many access links one client address may try.
    /// </summary>
    public static readonly AttemptLimit PerAddress = new("access-link:address", 30, TimeSpan.FromMinutes(15));

    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/auth/access-link", Handle).AllowAnonymous().WithTags("Auth").LimitAttemptsByAddress(PerAddress);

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
    ///     The link is spent by a single conditional update in the same transaction that saves the password, so of
    ///     several uses of one link at the same time only one gets the session and sets its password; the others get
    ///     the answer of a used link and change nothing. The session is never the administrator's.
    ///     Beyond <see cref="PerAddress" /> the attempt is refused with 429 before anything is checked.
    /// </remarks>
    private static async Task<IResult> Handle(
        UseAccessLinkRequest request, AppDbContext db, ITokenIssuer tokens, IOptions<AdminOptions> admins, TimeProvider clock,
        ILogger<UseAccessLink> logger, HttpContext http, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var found = await ReadAccessLink.FindAsync(request.Token, db, admins.Value, now, ct);
        if (found is null) return IdentityErrors.InvalidLink.ToProblem(http);
        var (link, user) = found.Value;

        if (PasswordRules.Check(request.Password) is { } broken) return broken.ToProblem(http);

        var (response, _) = await SessionStart.ForAsync(user, request.CondoId, db, tokens, admins.Value, http, ct, allowAdmin: false);
        if (response is not Ok<SessionResponse>) return response;

        var password = Passwords.Hash(request.Password!);
        await using (var transaction = await db.Database.BeginTransactionAsync(ct))
        {
            var spent = await db.Set<AccessLink>()
                .Where(l => l.Id == link.Id).Where(AccessLink.UsableAt(now))
                .ExecuteUpdateAsync(s => s.SetProperty(l => l.UsedAt, now), ct);
            if (spent == 0) return IdentityErrors.InvalidLink.ToProblem(http);

            var credential = await db.Set<PasswordCredential>().FirstOrDefaultAsync(c => c.UserId == user.Id, ct);
            if (credential is null) db.Add(new PasswordCredential(user.Id, password, clock.GetUtcNow()));
            else credential.Replace(password, clock.GetUtcNow());

            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
        }

        try
        {
            await PasswordLocks.ResetAsync(db, user.Email, CancellationToken.None);
        }
        catch (Exception e) when (e is DbException or DbUpdateException or InvalidOperationException)
        {
            // The password is set and the session issued; a count left behind only expires on its own.
            logger.LogWarning("The wrong passwords of a person were not cleared after an access link ({Failure})", e.GetType().Name);
        }

        return response;
    }
}
