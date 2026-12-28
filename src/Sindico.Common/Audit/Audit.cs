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
///     Required by the LGPD. Endpoints that return personal data of other people record the read before responding,
///     so a read that cannot be recorded fails the request instead of going unnoticed. Only what was opened is
///     written, never the values seen.
/// </remarks>
public interface IAccessLog
{
    /// <summary>
    ///     Records that the current user read the given fields of a resource.
    /// </summary>
    /// <param name="resource">The kind of resource, such as <c>condo</c>.</param>
    /// <param name="resourceId">The identifier of the resource.</param>
    /// <param name="fields">The sensitive fields that were read.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>A task that represents the asynchronous operation.</returns>
    Task RecordAsync(string resource, Guid resourceId, IReadOnlyCollection<string> fields, CancellationToken ct);

    /// <summary>
    ///     Records that the current user read the given fields of one person.
    /// </summary>
    /// <remarks>
    ///     Nothing is recorded when the person is the current user: people open their own data freely.
    /// </remarks>
    /// <param name="resource">The kind of resource, one of <see cref="AccessRecords" />.</param>
    /// <param name="personId">The identifier of the person the data is about.</param>
    /// <param name="fields">The fields that were read.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>A task that represents the asynchronous operation.</returns>
    Task RecordPersonAsync(string resource, Guid personId, IReadOnlyCollection<string> fields, CancellationToken ct);

    /// <summary>
    ///     Records that the current user read the given fields of a list of people of the condo of the request.
    /// </summary>
    /// <remarks>
    ///     One entry is written for the whole list, under the condo, and none when the list holds nobody but the
    ///     current user.
    /// </remarks>
    /// <param name="resource">The kind of list, one of <see cref="AccessRecords" />.</param>
    /// <param name="people">The identifiers of the people listed.</param>
    /// <param name="fields">The fields that were read.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>A task that represents the asynchronous operation.</returns>
    Task RecordListAsync(string resource, IEnumerable<Guid> people, IReadOnlyCollection<string> fields, CancellationToken ct);
}

/// <summary>
///     Provides the names under which reads of personal data are written to the access log.
/// </summary>
public static class AccessRecords
{
    /// <summary>The record of one person of the condo.</summary>
    public const string Member = "member";

    /// <summary>The list of the people of the condo.</summary>
    public const string MemberList = "member_list";

    /// <summary>The list of the employees of the condo with their contacts.</summary>
    public const string EmployeeList = "employee_list";

    /// <summary>The conversation of one person with the assistant.</summary>
    public const string Conversation = "conversation";

    /// <summary>The list of who talked to the assistant, with the last message of each person.</summary>
    public const string ConversationList = "conversation_list";

    /// <summary>The questions of several people that the assistant could not answer.</summary>
    public const string ConversationSummary = "conversation_summary";

    /// <summary>The people of one unit, or of the units of a floor or of a search.</summary>
    public const string UnitPeople = "unit_people";

    public const string Name = "name";
    public const string Email = "email";
    public const string Phone = "phone";
    public const string Unit = "unit";
    public const string Messages = "messages";
    public const string Questions = "questions";
}

/// <summary>
///     Decides whether a read of personal data is a read of somebody else's data.
/// </summary>
public static class PersonalRead
{
    /// <summary>
    ///     Returns whether the person whose data was read is someone other than the reader.
    /// </summary>
    /// <param name="reader">The identifier of the user who read, or <see langword="null" /> for the system.</param>
    /// <param name="person">The identifier of the person the data is about.</param>
    /// <returns><see langword="true" /> when the data belongs to another person.</returns>
    public static bool IsOfAnother(Guid? reader, Guid person) => reader != person;

    /// <summary>
    ///     Returns whether a list of people holds anyone other than the reader.
    /// </summary>
    /// <param name="reader">The identifier of the user who read, or <see langword="null" /> for the system.</param>
    /// <param name="people">The identifiers of the people listed.</param>
    /// <returns><see langword="true" /> when at least one of the people is not the reader.</returns>
    public static bool HoldsAnother(Guid? reader, IEnumerable<Guid> people) => people.Any(person => IsOfAnother(reader, person));
}
