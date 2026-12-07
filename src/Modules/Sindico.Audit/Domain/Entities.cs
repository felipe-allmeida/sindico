using Sindico.Common.Tenancy;

namespace Sindico.Audit.Domain;

/// <summary>
///     Represents a change to an entity, recorded field by field.
/// </summary>
/// <remarks>
///     One row is written per changed entity, in the same database operation as the change.
/// </remarks>
public sealed class ChangeLogEntry : ITenantOwned
{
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
    public string Source { get; private set; } = "";
    public string Entity { get; private set; } = "";
    public string EntityId { get; private set; } = "";
    public string Action { get; private set; } = "";
    public string ChangesJson { get; private set; } = "{}";
    public DateTimeOffset At { get; private set; }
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
    public string Source { get; private set; } = "";
    public string Resource { get; private set; } = "";
    public Guid ResourceId { get; private set; }
    public string Fields { get; private set; } = "";
    public DateTimeOffset At { get; private set; }
}
