namespace Sindico.Common.Audit;

/// <summary>
///     Represents who performs the current operation and where it comes from.
/// </summary>
/// <remarks>
///     Filled by the API from the session, or by the Worker with the job name.
/// </remarks>
public sealed class AuditContext
{
    /// <summary>
    ///     Gets or sets the identifier of the user performing the operation, or <see langword="null" /> for the system.
    /// </summary>
    public Guid? ActorUserId { get; set; }

    /// <summary>
    ///     Gets or sets where the operation comes from, such as <c>api</c> or the name of a job.
    /// </summary>
    public string Source { get; set; } = "system";

    /// <summary>
    ///     Gets or sets the role the user holds while performing the operation, by its name, or <see
    ///     cref="AuditRoles.Admin" /> for an administrator of the service; <see langword="null" /> when it is not known.
    /// </summary>
    public string? ActorRole { get; set; }

    /// <summary>
    ///     Gets or sets the number shared by everything recorded during the operation.
    /// </summary>
    /// <remarks>
    ///     One request, one job or one message of a conversation is one operation, so the audit shows what it changed
    ///     together.
    /// </remarks>
    public Guid ActionId { get; set; } = Guid.CreateVersion7();
}

/// <summary>
///     Marks an entity whose changes are recorded field by field in the change log.
/// </summary>
public interface IChangeTracked;

/// <summary>
///     Marks a change-tracked entity that belongs to no single condo, such as a person, whose changes are recorded
///     under the condo of the request that makes them.
/// </summary>
/// <remarks>
///     A change made by a request with no condo, such as a sign-in, is not recorded.
/// </remarks>
public interface ISharedChangeTracked : IChangeTracked;

/// <summary>
///     Marks a property whose value must never be written to the change log.
/// </summary>
/// <remarks>
///     The change log records that the property changed, with a redacted placeholder instead of the old and new
///     values. Reads of sensitive data are recorded through <see cref="IAccessLog" />.
/// </remarks>
[AttributeUsage(AttributeTargets.Property)]
public sealed class SensitiveAttribute : Attribute;

/// <summary>
///     Records who read which sensitive data.
/// </summary>
/// <remarks>
///     Required by the LGPD. Endpoints that return sensitive fields call <see cref="RecordAsync" /> before
///     responding.
/// </remarks>
public interface IAccessLog
{
    /// <summary>
    ///     Records that the current user read the given fields of a resource.
    /// </summary>
    /// <param name="resource">The kind of resource, such as <c>patient</c>.</param>
    /// <param name="resourceId">The identifier of the resource.</param>
    /// <param name="fields">The sensitive fields that were read.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>A task that represents the asynchronous operation.</returns>
    Task RecordAsync(string resource, Guid resourceId, IReadOnlyCollection<string> fields, CancellationToken ct);
}
