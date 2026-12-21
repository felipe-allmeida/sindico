using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Infrastructure;

/// <summary>
///     Holds the row of a person, by e-mail, until the transaction of the request ends.
/// </summary>
/// <remarks>
///     A request that counts the access links sent to a person within a period and then adds one holds the row
///     first, so requests for the same person sent at the same time wait their turn and none counts
///     before another saved what it added. Codes are counted the same way. Correcting the e-mail and changing the
///     password hold it too, so a link or a password of the old e-mail does not outlive the correction. The row is held by a command of its own (<c>UPDLOCK, HOLDLOCK</c>), so the
///     commands that follow read what was saved during the wait. When no person has the e-mail yet, the range of the
///     missing e-mail is held instead, so two requests do not both create the same person. It is called inside a
///     transaction; without one, the row is let go as soon as the command ends.
/// </remarks>
internal static class UserRows
{
    /// <summary>
    ///     Holds the row of the person with an e-mail, or the place where it would be.
    /// </summary>
    /// <param name="db">The database, inside a transaction.</param>
    /// <param name="email">The normalized e-mail.</param>
    /// <param name="ct">The cancellation token.</param>
    public static Task HoldAsync(AppDbContext db, string email, CancellationToken ct) =>
        db.Database.ExecuteSqlAsync($"SELECT id FROM users WITH (UPDLOCK, HOLDLOCK) WHERE email = {email}", ct);
}
