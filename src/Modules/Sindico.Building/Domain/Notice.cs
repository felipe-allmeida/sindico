using Sindico.Common.Audit;
using Sindico.Common.Results;
using Sindico.Common.Tenancy;

namespace Sindico.Building.Domain;

/// <summary>
///     Represents a notice from the management team to the whole building.
/// </summary>
/// <remarks>
///     A notice is never edited. One that no longer applies is withdrawn and stops being listed.
/// </remarks>
public sealed class Notice : ITenantOwned, IChangeTracked
{
    public const int TitleMaxLength = 120;
    public const int BodyMaxLength = 4000;

    private Notice() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public string Title { get; private set; } = "";
    public string Body { get; private set; } = "";
    public Guid PublishedByUserId { get; private set; }
    public DateTimeOffset PublishedAt { get; private set; }
    public DateTimeOffset? WithdrawnAt { get; private set; }

    public static Result<Notice> Publish(string? title, string? body, Guid by, DateTimeOffset now)
    {
        var t = (title ?? "").Trim();
        if (t.Length == 0) return BuildingErrors.TitleRequired;
        if (t.Length > TitleMaxLength) return BuildingErrors.TitleTooLong;
        var b = (body ?? "").Trim();
        if (b.Length == 0) return BuildingErrors.BodyRequired;
        if (b.Length > BodyMaxLength) return BuildingErrors.BodyTooLong;
        return new Notice { Id = Guid.CreateVersion7(), Title = t, Body = b, PublishedByUserId = by, PublishedAt = now };
    }

    public Error? Withdraw(DateTimeOffset now)
    {
        if (WithdrawnAt is not null) return BuildingErrors.NoticeWithdrawn;
        WithdrawnAt = now;
        return null;
    }
}
