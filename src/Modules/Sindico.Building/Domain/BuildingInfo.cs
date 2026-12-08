using Sindico.Common.Audit;
using Sindico.Common.Results;
using Sindico.Common.Tenancy;

namespace Sindico.Building.Domain;

/// <summary>
///     Represents something residents ask about the building that is not a common area, such as which internet
///     providers serve it or where the trash goes, as the management team answers it.
/// </summary>
/// <remarks>
///     <para>
///         An item is either about one of the topics every building has, known by <see cref="Topic" />, or one the
///         team created for this building, with no topic. A building has at most one item per topic.
///     </para>
///     <para>
///         The title of a topic is the one shown when the item was saved, kept so the conversation tells it without
///         knowing the list. A removed item stops being listed and told, and its row stays for the record.
///     </para>
/// </remarks>
public sealed class BuildingInfo : ITenantOwned, IChangeTracked
{
    public const int TitleMaxLength = 120;
    public const int TextMaxLength = 2000;

    /// <summary>
    ///     The topics every building has, by the name the site knows each one by.
    /// </summary>
    public static readonly IReadOnlySet<string> Topics = new HashSet<string>(StringComparer.Ordinal)
    {
        "internet", "gas", "water_power", "trash_room", "recycling", "front_desk", "visitors", "deliveries", "contractors",
        "quiet_hours", "pets", "renovations", "moving", "parking", "bicycles", "ev_charging", "manager", "caretaker",
        "administrator", "emergencies",
    };

    private BuildingInfo() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }

    /// <summary>
    ///     Gets the topic the item answers, or <see langword="null" /> for one the team created.
    /// </summary>
    public string? Topic { get; private set; }

    public string Title { get; private set; } = "";
    public string Text { get; private set; } = "";
    public DateTimeOffset UpdatedAt { get; private set; }
    public DateTimeOffset? RemovedAt { get; private set; }

    public bool IsRemoved => RemovedAt is not null;

    public static Result<BuildingInfo> Create(string? topic, string? title, string? text, DateTimeOffset now)
    {
        if (topic is not null && !Topics.Contains(topic)) return BuildingErrors.InfoTopicUnknown;
        var info = new BuildingInfo { Id = Guid.CreateVersion7(), Topic = topic };
        return info.Change(title, text, now) is { } error ? error : info;
    }

    public Error? Change(string? title, string? text, DateTimeOffset now)
    {
        if (IsRemoved) return BuildingErrors.InfoNotFound;
        var (heading, body) = ((title ?? "").Trim(), (text ?? "").Trim());
        if (heading.Length == 0) return BuildingErrors.InfoTitleRequired;
        if (heading.Length > TitleMaxLength) return BuildingErrors.InfoTitleTooLong;
        if (body.Length == 0) return BuildingErrors.InfoTextRequired;
        if (body.Length > TextMaxLength) return BuildingErrors.InfoTextTooLong;

        (Title, Text, UpdatedAt) = (heading, body, now);
        return null;
    }

    public Error? Remove(DateTimeOffset now)
    {
        if (IsRemoved) return BuildingErrors.InfoNotFound;
        RemovedAt = now;
        return null;
    }
}
