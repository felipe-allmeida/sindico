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
///     exactly because it was somebody else's. The mark of a password taken away is left, also for who had none, so a
///     session still open cannot create a new one: the person does it with the link sent to the new e-mail or, after
///     signing in with the new e-mail, on My account. Nothing is saved here: <see cref="MemberDesk" /> saves it with the new e-mail.
/// </remarks>
public sealed class PasswordDepartures(AppDbContext db, TimeProvider clock) : IMembershipObserver
{
    public async Task EmailChangingAsync(Guid userId, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var credential = await db.Set<PasswordCredential>().FirstOrDefaultAsync(c => c.UserId == userId, ct);
        if (credential is null) db.Add(PasswordCredential.TakenAway(userId, now));
        else credential.TakeAway(now);

        var links = await db.Set<AccessLink>().Where(l => l.UserId == userId).Where(AccessLink.UsableAt(now)).ToListAsync(ct);
        foreach (var link in links) link.Revoke(now);
    }
}
