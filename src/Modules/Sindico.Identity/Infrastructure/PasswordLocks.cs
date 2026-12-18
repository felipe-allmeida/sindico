using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Infrastructure;

/// <summary>
///     Counts and clears the wrong passwords of an e-mail in the database, one request at a time.
/// </summary>
/// <remarks>
///     Each change runs in a transaction of its own that first creates the row of the e-mail when it is missing and
///     holds it (<c>UPDLOCK, HOLDLOCK</c>) until the change is saved. Requests for the same e-mail sent at the same
///     time therefore wait their turn: none reads a count another is about to change, and two first tries at a new
///     e-mail do not both insert it. The rules themselves stay in <see cref="PasswordLock" />. Each change saves every
///     pending change of the context, so it is called before the request adds anything of its own.
/// </remarks>
internal static class PasswordLocks
{
    /// <summary>
    ///     Counts a try for an e-mail before its password is checked.
    /// </summary>
    /// <param name="db">The database.</param>
    /// <param name="email">The normalized e-mail.</param>
    /// <param name="now">The time of the try.</param>
    /// <param name="ct">The cancellation token.</param>
    /// <returns><see langword="false" /> when the e-mail is locked and the password must not be checked.</returns>
    /// <remarks>
    ///     The try counts as a failure until <see cref="ResetAsync" /> says it was right. Counting first is what keeps
    ///     a burst of tries from getting more than <see cref="PasswordLock.MaxFailures" /> passwords checked.
    /// </remarks>
    public static Task<bool> TryChargeAsync(AppDbContext db, string email, DateTimeOffset now, CancellationToken ct) =>
        ChangeAsync(db, email, guard =>
        {
            if (guard.IsLocked(now)) return false;
            guard.Fail(now);
            return true;
        }, ct);

    /// <summary>
    ///     Starts the count of an e-mail again, after a right password or a new one.
    /// </summary>
    /// <param name="db">The database.</param>
    /// <param name="email">The normalized e-mail.</param>
    /// <param name="ct">The cancellation token.</param>
    /// <remarks>
    ///     Callers pass <see cref="CancellationToken.None" /> rather than the token of the request: once a right
    ///     password was checked, a client that disconnects must not leave the try counted, which on the fifth try
    ///     would lock the e-mail after a right password.
    /// </remarks>
    public static Task ResetAsync(AppDbContext db, string email, CancellationToken ct) =>
        ChangeAsync(db, email, guard =>
        {
            guard.Succeed();
            return true;
        }, ct);

    private static async Task<bool> ChangeAsync(AppDbContext db, string email, Func<PasswordLock, bool> change, CancellationToken ct)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlAsync(
            $"""
             INSERT INTO password_locks (email, failures, locked_until)
             SELECT {email}, 0, NULL
             WHERE NOT EXISTS (SELECT 1 FROM password_locks WITH (UPDLOCK, HOLDLOCK) WHERE email = {email})
             """, ct);
        var guard = await db.Set<PasswordLock>().SingleAsync(l => l.Email == email, ct);
        try
        {
            var result = change(guard);
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            return result;
        }
        finally
        {
            // A later change in the same request reads the row again rather than this copy.
            db.Entry(guard).State = EntityState.Detached;
        }
    }
}
