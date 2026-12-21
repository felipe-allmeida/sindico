using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;
using Sindico.Common.Security;
using Sindico.Identity.Domain;
using Sindico.Persistence;

namespace Sindico.Identity.Infrastructure;

/// <summary>
///     Ends the password and the access links of a person whose e-mail changes.
/// </summary>
/// <remarks>
///     Whoever holds the old mailbox may know the password or have a link to set one, and the e-mail may be changed
///     exactly because it was somebody else's. The password is replaced by one nobody knows rather than removed: a
///     session still open would otherwise create a new one without proving anything. The person sets theirs with the
///     link sent to the new e-mail. Nothing is saved here: <see cref="MemberDesk" /> saves it with the new e-mail.
/// </remarks>
public sealed class PasswordDepartures(AppDbContext db, TimeProvider clock) : IMembershipObserver
{
    public async Task EmailChangingAsync(Guid userId, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var unknown = Passwords.Hash(Convert.ToHexString(RandomNumberGenerator.GetBytes(32)));
        var credential = await db.Set<PasswordCredential>().FirstOrDefaultAsync(c => c.UserId == userId, ct);
        if (credential is null) db.Add(new PasswordCredential(userId, unknown, now));
        else credential.Replace(unknown, now);

        var links = await db.Set<AccessLink>().Where(l => l.UserId == userId).Where(AccessLink.UsableAt(now)).ToListAsync(ct);
        foreach (var link in links) link.Revoke(now);
    }
}
