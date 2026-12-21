using System.Security.Claims;
using Sindico.Common.Results;
using Sindico.Common.Security;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Infrastructure;

/// <summary>
///     Represents who acts on the people of the condo: the person of the session and their role there.
/// </summary>
public sealed record Actor(Guid UserId, Role Role)
{
    /// <summary>
    ///     Returns the actor of a condo session.
    /// </summary>
    public static Actor Of(ClaimsPrincipal session) =>
        new(Guid.Parse(session.FindFirstValue("sub")!), Enum.Parse<Role>(session.FindFirstValue(IdentityClaims.Role)!));
}

/// <summary>
///     Takes people out of the condo and changes their role or e-mail, the one place where these happen.
/// </summary>
/// <remarks>
///     Every <see cref="IMembershipObserver" /> registered is told before the change is saved, in the same database
///     operation, so a module that keeps something of the person (the links to units, the devices remembered at
///     sign-in) ends it together with the change. The change log records the membership, the person and what each
///     observer changed.
/// </remarks>
public sealed class MemberDesk(AppDbContext db, SharedAccounts shared, IEnumerable<IMembershipObserver> observers)
{
    /// <summary>
    ///     Takes a person out of the condo of the request.
    /// </summary>
    /// <param name="actor">Who acts.</param>
    /// <param name="userId">The person.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>The error that kept the person in, or <see langword="null" /> when they left.</returns>
    /// <remarks>
    ///     The membership is removed and the account is kept: it may belong to other condos, and the requests,
    ///     bookings and change log of the person keep pointing at it.
    /// </remarks>
    public async Task<Error?> RemoveAsync(Actor actor, Guid userId, CancellationToken ct)
    {
        var membership = await db.Set<Membership>().FirstOrDefaultAsync(m => m.UserId == userId, ct);
        if (membership is null) return IdentityErrors.MemberNotFound;
        if (MembershipRules.Remove(actor.Role, actor.UserId == userId, membership.Role, await ManagersAsync(ct)) is { } error) return error;

        foreach (var observer in observers) await observer.LeavingAsync(userId, ct);
        db.Remove(membership);
        await db.SaveChangesAsync(ct);
        return null;
    }

    /// <summary>
    ///     Gives a person of the condo of the request another role.
    /// </summary>
    /// <param name="actor">Who acts.</param>
    /// <param name="userId">The person.</param>
    /// <param name="role">The new role.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>The error that kept the role, or <see langword="null" /> when it changed or was already the same.</returns>
    public async Task<Error?> ChangeRoleAsync(Actor actor, Guid userId, Role role, CancellationToken ct)
    {
        var membership = await db.Set<Membership>().FirstOrDefaultAsync(m => m.UserId == userId, ct);
        if (membership is null) return IdentityErrors.MemberNotFound;
        if (ApplyRole(actor, membership, role, await ManagersAsync(ct)) is { } error) return error;

        await db.SaveChangesAsync(ct);
        return null;
    }

    /// <summary>
    ///     Changes the role of a membership already loaded, without saving.
    /// </summary>
    /// <param name="actor">Who acts.</param>
    /// <param name="membership">The membership of the person.</param>
    /// <param name="role">The new role.</param>
    /// <param name="managers">How many managers the condo has now.</param>
    /// <returns>The error that kept the role, or <see langword="null" /> when it changed or was already the same.</returns>
    internal static Error? ApplyRole(Actor actor, Membership membership, Role role, int managers)
    {
        if (membership.Role == role) return null;
        if (MembershipRules.ChangeRole(actor.Role, actor.UserId == membership.UserId, membership.Role, role, managers) is { } error) return error;
        membership.ChangeRole(role);
        return null;
    }

    /// <summary>
    ///     Changes the e-mail a person of the condo of the request signs in with.
    /// </summary>
    /// <param name="actor">Who acts.</param>
    /// <param name="userId">The person.</param>
    /// <param name="email">The new e-mail.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>The error that kept the e-mail, or <see langword="null" /> when it changed or was already the same.</returns>
    /// <remarks>
    ///     An address another person uses is refused, whatever condo that person is in. The e-mail of a person who
    ///     is also in another condo is never changed here (<see cref="SharedAccounts" />): it is their key there too.
    /// </remarks>
    public async Task<Error?> ChangeEmailAsync(Actor actor, Guid userId, string? email, CancellationToken ct)
    {
        var membership = await db.Set<Membership>().FirstOrDefaultAsync(m => m.UserId == userId, ct);
        if (membership is null) return IdentityErrors.MemberNotFound;
        if (MembershipRules.ChangeEmail(actor.Role, actor.UserId == userId, membership.Role) is { } refused) return refused;
        if (await shared.InAnotherCondoAsync(userId, membership.CondoId, ct)) return IdentityErrors.EmailShared;

        if (!EmailAddress.LooksValid(email)) return IdentityErrors.InvalidEmail;
        var address = EmailAddress.Normalize(email!);
        var user = await db.Set<User>().FirstAsync(u => u.Id == userId, ct);
        if (user.Email == address) return null;
        if (await db.Set<User>().AnyAsync(u => u.Email == address && u.Id != userId, ct)) return IdentityErrors.EmailTaken;

        // Holding the row makes a link asked for at the same moment wait: it is seen and ended here, or it finds nobody.
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await UserRows.HoldAsync(db, user.Email, ct);
        user.ChangeEmail(address);
        foreach (var observer in observers) await observer.EmailChangingAsync(userId, ct);
        try
        {
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
        }
        catch (DbUpdateException e) when (e.IsUniqueViolation())
        {
            return IdentityErrors.EmailTaken;
        }
        return null;
    }

    private Task<int> ManagersAsync(CancellationToken ct) => db.Set<Membership>().CountAsync(m => m.Role == Role.Manager, ct);
}
