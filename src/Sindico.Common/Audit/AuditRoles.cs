namespace Sindico.Common.Audit;

/// <summary>
///     Provides the names under which the audit records who acted, besides the names of the roles of a condo.
/// </summary>
public static class AuditRoles
{
    /// <summary>
    ///     An administrator of the service, who belongs to no condo.
    /// </summary>
    public const string Admin = "Admin";

    /// <summary>
    ///     The system itself, when nobody asked for what was done.
    /// </summary>
    public const string System = "System";

    /// <summary>
    ///     Returns the name to record for who performs the current operation.
    /// </summary>
    /// <param name="audit">Who performs the current operation.</param>
    /// <returns>
    ///     The role of the person, <see cref="System" /> when there is no person, or <see langword="null" /> for a
    ///     person whose role is not known.
    /// </returns>
    public static string? Of(AuditContext audit) => audit.ActorUserId is null ? System : audit.ActorRole;
}
