using Sindico.Common.Tenancy;

namespace Sindico.Audit.Domain;

/// <summary>
///     Represents a change to an entity, recorded field by field.
/// </summary>
/// <remarks>
///     One row is written per changed entity, in the same database operation as the change. The name of the changed
///     thing, the role of who changed it and the number of the action are written with it, so they stay as they
///     were at that moment. A record written before they existed has no <see cref="ActionId" />.
/// </remarks>
public sealed class ChangeLogEntry : ITenantOwned
{
    public const int NameMaxLength = 300;
    public const int RoleMaxLength = 20;

    private ChangeLogEntry() { }

    public ChangeLogEntry(Guid condoId, Guid? actorUserId, string source, string entity, string entityId,
        string action, string changesJson, DateTimeOffset at)
    {
        Id = Guid.CreateVersion7();
        CondoId = condoId;
        ActorUserId = actorUserId;
        Source = source;
        Entity = entity;
        EntityId = entityId;
        Action = action;
        ChangesJson = changesJson;
        At = at;
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid? ActorUserId { get; private set; }

    /// <summary>
    ///     Gets the role the actor held when the change was made, by its name, or <see langword="null" /> when it
    ///     is not known.
    /// </summary>
    public string? ActorRole { get; private set; }

    public string Source { get; private set; } = "";

    /// <summary>
    ///     Gets the number shared by everything changed in the same operation, or <see langword="null" /> in a record
    ///     older than the number.
    /// </summary>
    public Guid? ActionId { get; private set; }

    public string Entity { get; private set; } = "";
    public string EntityId { get; private set; } = "";
    public string Action { get; private set; } = "";

    /// <summary>
    ///     Gets the name the changed thing had right after the change, or <see langword="null" /> when it has none.
    /// </summary>
    public string? Subject { get; private set; }

    /// <summary>
    ///     Gets the name of the person the change is about, or <see langword="null" /> when it is about nobody.
    /// </summary>
    public string? PersonName { get; private set; }

    public string ChangesJson { get; private set; } = "{}";
    public DateTimeOffset At { get; private set; }

    /// <summary>
    ///     Says which operation made the change and what role the actor held.
    /// </summary>
    public ChangeLogEntry In(Guid actionId, string? actorRole)
    {
        (ActionId, ActorRole) = (actionId, actorRole);
        return this;
    }

    /// <summary>
    ///     Gives the record the names it lacks.
    /// </summary>
    /// <remarks>
    ///     A name already recorded is kept: only a record older than the names receives them.
    /// </remarks>
    public ChangeLogEntry Name(string? subject, string? personName, string? actorRole = null)
    {
        Subject ??= Cut(subject);
        PersonName ??= Cut(personName);
        ActorRole ??= actorRole;
        return this;
    }

    private static string? Cut(string? name) =>
        string.IsNullOrWhiteSpace(name) ? null : name.Length <= NameMaxLength ? name : name[..NameMaxLength];
}

/// <summary>
///     Represents a read of sensitive data.
/// </summary>
/// <remarks>
///     Records who opened which fields of which resource, as required by the LGPD.
/// </remarks>
public sealed class AccessLogEntry : ITenantOwned
{
    private AccessLogEntry() { }

    public AccessLogEntry(Guid? actorUserId, string source, string resource, Guid resourceId, string fields, DateTimeOffset at)
    {
        Id = Guid.CreateVersion7();
        ActorUserId = actorUserId;
        Source = source;
        Resource = resource;
        ResourceId = resourceId;
        Fields = fields;
        At = at;
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid? ActorUserId { get; private set; }

    /// <summary>
    ///     Gets the role the reader held at the moment of the read, by its name, or <see langword="null" /> when it
    ///     is not known.
    /// </summary>
    public string? ActorRole { get; private set; }

    public string Source { get; private set; } = "";
    public string Resource { get; private set; } = "";
    public Guid ResourceId { get; private set; }
    public string Fields { get; private set; } = "";
    public DateTimeOffset At { get; private set; }

    /// <summary>
    ///     Says what role the reader held, once.
    /// </summary>
    public void By(string? actorRole) => ActorRole ??= actorRole;
}
