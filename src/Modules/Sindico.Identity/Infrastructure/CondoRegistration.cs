using Sindico.Common.Results;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Infrastructure;

/// <summary>
///     Creates a condo together with its manager; shared by the open registration and by the administrator.
/// </summary>
public static class CondoRegistration
{
    /// <summary>
    ///     Validates the input and creates the condo, reusing the user if the e-mail already has one.
    /// </summary>
    /// <param name="db">The database context.</param>
    /// <param name="condoName">The name of the condo.</param>
    /// <param name="managerName">The name of the manager, used only if the e-mail has no user yet.</param>
    /// <param name="managerEmail">The e-mail of the manager.</param>
    /// <param name="now">The current moment.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>The error, or the created condo and its manager.</returns>
    public static async Task<(Error? Error, Condo? Condo, User? Manager)> CreateAsync(
        AppDbContext db, string? condoName, string? managerName, string? managerEmail, DateTimeOffset now,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(condoName) || string.IsNullOrWhiteSpace(managerName))
            return (IdentityErrors.NameRequired, null, null);
        if (!EmailAddress.LooksValid(managerEmail))
            return (IdentityErrors.InvalidEmail, null, null);

        var address = EmailAddress.Normalize(managerEmail!);
        var manager = await db.Set<User>().FirstOrDefaultAsync(u => u.Email == address, ct);
        if (manager is null)
        {
            manager = new User(address, managerName, now);
            db.Add(manager);
        }

        var condo = new Condo(condoName, now);
        db.Add(condo);
        db.Add(new Membership(condo.Id, manager.Id, Role.Manager, now));
        await db.SaveChangesAsync(ct);
        return (null, condo, manager);
    }
}
