using Sindico.Common.Security;

namespace Sindico.Identity.Domain;

public enum Role
{
    /// <summary>
    ///     A person who lives in or owns a unit of the condo.
    /// </summary>
    /// <remarks>
    ///     Never reads the personal data of the neighbours.
    /// </remarks>
    Resident = 1,
    /// <summary>
    ///     A member of the board, who oversees the manager.
    /// </summary>
    Counselor = 2,
    /// <summary>
    ///     A person of the management team who works for the manager.
    /// </summary>
    Staff = 3,
    /// <summary>
    ///     The manager of the condo (the "síndico").
    /// </summary>
    Manager = 4,
    /// <summary>
    ///     The deputy manager of the condo.
    /// </summary>
    DeputyManager = 5,
}

public static class RolePermissions
{
    private static readonly IReadOnlySet<string> Resident = new HashSet<string> { Permissions.TicketsOpen, Permissions.FinanceRead, Permissions.BuildingRead, Permissions.ServiceRead };

    private static readonly IReadOnlySet<string> Counselor = new HashSet<string>(Resident)
    {
        Permissions.UnitsRead, Permissions.MembersRead,
    };

    private static readonly IReadOnlySet<string> Staff = new HashSet<string>(Counselor)
    {
        Permissions.UnitsWrite, Permissions.MembersManage, Permissions.TicketsHandle, Permissions.FinanceWrite, Permissions.BuildingWrite, Permissions.ServiceWrite,
    };

    private static readonly IReadOnlySet<string> DeputyManager = new HashSet<string>(Staff)
    {
        Permissions.ConversationsRead,
    };

    private static readonly IReadOnlySet<string> Manager = new HashSet<string>(DeputyManager)
    {
        Permissions.AuditRead, Permissions.ContractWrite,
    };

    public static IReadOnlySet<string> Of(Role role) => role switch
    {
        Role.Resident => Resident,
        Role.Counselor => Counselor,
        Role.Staff => Staff,
        Role.DeputyManager => DeputyManager,
        Role.Manager => Manager,
        _ => throw new ArgumentOutOfRangeException(nameof(role), role, "Unknown role."),
    };

    /// <summary>
    ///     Returns whether a person with the <paramref name="actor" /> role can give the <paramref name="target" />
    ///     role to someone.
    /// </summary>
    /// <remarks>
    ///     The manager gives any role. The staff and deputy manager give the resident and counselor roles.
    /// </remarks>
    public static bool CanGrant(Role actor, Role target) => actor switch
    {
        Role.Manager => Enum.IsDefined(target),
        Role.Staff or Role.DeputyManager => target is Role.Resident or Role.Counselor,
        _ => false,
    };
}
