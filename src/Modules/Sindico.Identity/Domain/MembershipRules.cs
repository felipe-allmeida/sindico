using Sindico.Common.Results;

namespace Sindico.Identity.Domain;

/// <summary>
///     Decides who can change the role, the e-mail or the presence of a person in the condo.
/// </summary>
/// <remarks>
///     Nobody changes their own role, e-mail or presence here. Acting on a person needs the power to give both the
///     role the person has and, for a change of role, the one they get (<see cref="RolePermissions.CanGrant" />), so
///     the staff never acts on the manager or on another member of the staff. The condo is never left without a
///     manager.
/// </remarks>
public static class MembershipRules
{
    /// <summary>
    ///     Returns why the actor cannot give the person a new role, or <see langword="null" /> when they can.
    /// </summary>
    /// <param name="actor">The role of who acts.</param>
    /// <param name="self">Whether the person is the one who acts.</param>
    /// <param name="current">The role the person has.</param>
    /// <param name="target">The role the person would get.</param>
    /// <param name="managers">How many managers the condo has now.</param>
    public static Error? ChangeRole(Role actor, bool self, Role current, Role target, int managers)
    {
        if (self) return IdentityErrors.OwnRole;
        if (!RolePermissions.CanGrant(actor, current) || !RolePermissions.CanGrant(actor, target)) return IdentityErrors.RoleNotAllowed;
        if (current == Role.Manager && target != Role.Manager && managers <= 1) return IdentityErrors.LastManager;
        return null;
    }

    /// <summary>
    ///     Returns why the actor cannot take the person out of the condo, or <see langword="null" /> when they can.
    /// </summary>
    /// <param name="actor">The role of who acts.</param>
    /// <param name="self">Whether the person is the one who acts.</param>
    /// <param name="current">The role the person has.</param>
    /// <param name="managers">How many managers the condo has now.</param>
    public static Error? Remove(Role actor, bool self, Role current, int managers)
    {
        if (self) return IdentityErrors.OwnRemoval;
        if (!RolePermissions.CanGrant(actor, current)) return IdentityErrors.ManagerOnly;
        if (current == Role.Manager && managers <= 1) return IdentityErrors.LastManager;
        return null;
    }

    /// <summary>
    ///     Returns why the actor cannot change the e-mail the person signs in with, or <see langword="null" /> when
    ///     they can.
    /// </summary>
    /// <param name="actor">The role of who acts.</param>
    /// <param name="self">Whether the person is the one who acts.</param>
    /// <param name="current">The role the person has.</param>
    /// <remarks>
    ///     Whoever chooses the e-mail of a person can sign in as that person, so the staff never chooses the e-mail of
    ///     the manager or of the staff.
    /// </remarks>
    public static Error? ChangeEmail(Role actor, bool self, Role current)
    {
        if (self) return IdentityErrors.OwnEmail;
        if (!RolePermissions.CanGrant(actor, current)) return IdentityErrors.ManagerOnly;
        return null;
    }
}
