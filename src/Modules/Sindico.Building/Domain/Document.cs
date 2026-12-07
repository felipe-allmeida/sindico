using Sindico.Common.Audit;
using Sindico.Common.Files;
using Sindico.Common.Results;
using Sindico.Common.Tenancy;

namespace Sindico.Building.Domain;

public enum DocumentCategory
{
    /// <summary>
    ///     Minutes of assemblies and board meetings.
    /// </summary>
    Minutes = 1,
    /// <summary>
    ///     The condo convention and the house rules.
    /// </summary>
    Rules = 2,
    /// <summary>
    ///     Permits, technical reports and inspection certificates.
    /// </summary>
    Reports = 3,
    Insurance = 4,
    Contracts = 5,
    /// <summary>
    ///     Monthly and yearly statements of the accounts.
    /// </summary>
    Accounts = 6,
    Other = 7,
}

/// <summary>
///     Represents a document of the building that every person of the condo can read.
/// </summary>
/// <remarks>
///     The row is the document; the bytes are in the file store under <see cref="FileRules.StorageKey" />. A removed
///     document stops being listed and downloaded, and its row stays for the record.
/// </remarks>
public sealed class Document : ITenantOwned, IChangeTracked
{
    public const int TitleMaxLength = 120;

    private Document() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public string Title { get; private set; } = "";
    public DocumentCategory Category { get; private set; }
    public string FileName { get; private set; } = "";
    public string ContentType { get; private set; } = "";
    public long Size { get; private set; }
    public Guid UploadedByUserId { get; private set; }
    public DateTimeOffset UploadedAt { get; private set; }
    public DateTimeOffset? RemovedAt { get; private set; }

    public bool IsRemoved => RemovedAt is not null;

    public static Result<Document> Create(
        string? title, string? category, string? fileName, ReadOnlySpan<byte> header, long size, Guid uploadedBy, DateTimeOffset now)
    {
        var t = (title ?? "").Trim();
        if (t.Length == 0) return BuildingErrors.TitleRequired;
        if (t.Length > TitleMaxLength) return BuildingErrors.TitleTooLong;
        if (!EnumName.TryParse<DocumentCategory>(category, out var c))
            return BuildingErrors.InvalidCategory;
        if (size <= 0) return BuildingErrors.FileRequired;
        if (size > FileRules.MaxSize) return BuildingErrors.FileTooLarge;
        if (FileRules.DetectType(header) is not { } type) return BuildingErrors.FileTypeNotAllowed;

        return new Document
        {
            Id = Guid.CreateVersion7(), Title = t, Category = c, FileName = FileRules.CleanName(fileName), ContentType = type,
            Size = size, UploadedByUserId = uploadedBy, UploadedAt = now,
        };
    }

    public Error? Remove(DateTimeOffset now)
    {
        if (IsRemoved) return BuildingErrors.DocumentRemoved;
        RemovedAt = now;
        return null;
    }
}
