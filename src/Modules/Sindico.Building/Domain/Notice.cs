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
    public const int MaxAttachments = 5;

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

/// <summary>
///     Represents a file published together with a notice, such as a photo or a document.
/// </summary>
/// <remarks>
///     Like the notice, it is never changed. The bytes are in the file store, under the identifier of the attachment.
/// </remarks>
public sealed class NoticeAttachment : ITenantOwned
{
    private NoticeAttachment() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid NoticeId { get; private set; }
    public string FileName { get; private set; } = "";
    public string ContentType { get; private set; } = "";
    public long Size { get; private set; }

    /// <summary>
    ///     Gets the place of the file among the files of the notice, in the order they were chosen.
    /// </summary>
    public int Position { get; private set; }

    public static Result<NoticeAttachment> Create(Guid noticeId, int position, string? fileName, ReadOnlySpan<byte> header, long size)
    {
        if (size <= 0) return BuildingErrors.FileRequired;
        if (size > Sindico.Common.Files.FileRules.MaxSize) return BuildingErrors.FileTooLarge;
        if (Sindico.Common.Files.FileRules.DetectType(header) is not { } type) return BuildingErrors.FileTypeNotAllowed;
        return new NoticeAttachment
        {
            Id = Guid.CreateVersion7(), NoticeId = noticeId, FileName = Sindico.Common.Files.FileRules.CleanName(fileName),
            ContentType = type, Size = size, Position = position,
        };
    }
}
