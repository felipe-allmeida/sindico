namespace Sindico.Common.Audit;

/// <summary>
///     Represents the value of one field before and after a recorded change, as text.
/// </summary>
/// <param name="Before">The value before, or <see langword="null" /> when there was none.</param>
/// <param name="After">The value after, or <see langword="null" /> when there is none.</param>
public sealed record TrailField(string? Before, string? After);

/// <summary>
///     Represents one recorded change of a thing of the condo.
/// </summary>
/// <param name="At">When the change was saved, by the server clock.</param>
/// <param name="ActorUserId">Who made it, or <see langword="null" /> for the system.</param>
/// <param name="Source">Where it came from, such as <c>api</c> or <c>conversation</c>.</param>
/// <param name="Action">What was done: <see cref="Added" />, <see cref="Modified" /> or <see cref="Deleted" />.</param>
/// <param name="Fields">The fields that changed, by the name of the property.</param>
public sealed record TrailEntry(
    DateTimeOffset At, Guid? ActorUserId, string Source, string Action, IReadOnlyDictionary<string, TrailField> Fields)
{
    public const string Added = "Added";
    public const string Modified = "Modified";
    public const string Deleted = "Deleted";
}

/// <summary>
///     Reads the recorded changes of one thing of the condo of the request.
/// </summary>
/// <remarks>
///     Declared here and implemented by the audit module, so that a module can tell the history of its own records
///     without referencing it. A value marked as sensitive comes redacted, as it was recorded.
/// </remarks>
public interface IChangeTrail
{
    /// <summary>
    ///     Returns the changes of one thing, from the oldest to the newest.
    /// </summary>
    /// <param name="entity">The name of the class of the thing, as the change log writes it.</param>
    /// <param name="id">The identifier of the thing.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>The recorded changes.</returns>
    Task<IReadOnlyList<TrailEntry>> OfAsync(string entity, Guid id, CancellationToken ct);
}
