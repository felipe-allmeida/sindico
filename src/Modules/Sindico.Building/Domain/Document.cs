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
///     Specifies how far the reading of the text of a document went.
/// </summary>
public enum DocumentReading
{
    /// <summary>
    ///     Nobody asked for the text of this document.
    /// </summary>
    NotRead = 0,
    Waiting = 1,
    Ready = 2,
    Failed = 3,
    /// <summary>
    ///     The file was read to the end and has nothing written in it, as a photo of the building.
    /// </summary>
    NoText = 4,
}

/// <summary>
///     Represents the text read from a document, kept apart so that listing documents never carries it.
/// </summary>
public sealed class DocumentText : ITenantOwned
{
    private DocumentText() { }

    public DocumentText(Guid documentId, string text)
    {
        DocumentId = documentId;
        Text = text;
    }

    public Guid DocumentId { get; private set; }
    public Guid CondoId { get; private set; }
    public string Text { get; private set; } = "";

    public void Replace(string text) => Text = text;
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

    /// <summary>
    ///     The largest document accepted. A scanned convention of dozens of pages goes well past the limit of other files.
    /// </summary>
    public const long MaxSize = 60 * 1024 * 1024;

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

    /// <summary>
    ///     Gets a value indicating whether the conversation may answer questions of residents from this document.
    /// </summary>
    public bool UseInAnswers { get; private set; }

    public DocumentReading Reading { get; private set; }

    public bool IsRemoved => RemovedAt is not null;

    public static Result<Document> Create(
        string? title, string? category, string? fileName, ReadOnlySpan<byte> header, long size, Guid uploadedBy, DateTimeOffset now,
        bool useInAnswers = false)
    {
        var t = (title ?? "").Trim();
        if (t.Length == 0) return BuildingErrors.TitleRequired;
        if (t.Length > TitleMaxLength) return BuildingErrors.TitleTooLong;
        if (!EnumName.TryParse<DocumentCategory>(category, out var c))
            return BuildingErrors.InvalidCategory;
        if (size <= 0) return BuildingErrors.FileRequired;
        if (size > MaxSize) return DocumentErrors.DocumentTooLarge;
        if (FileRules.DetectType(header) is not { } type) return BuildingErrors.FileTypeNotAllowed;

        return new Document
        {
            Id = Guid.CreateVersion7(), Title = t, Category = c, FileName = FileRules.CleanName(fileName), ContentType = type,
            Size = size, UploadedByUserId = uploadedBy, UploadedAt = now, UseInAnswers = useInAnswers,
            Reading = useInAnswers ? DocumentReading.Waiting : DocumentReading.NotRead,
        };
    }

    /// <summary>
    ///     Marks the document to answer questions or stops using it. Marking a document that was not read to the end yet puts
    ///     it to wait for the reading, and returns <see langword="true" /> when it has to go to the line.
    /// </summary>
    public bool Answer(bool use)
    {
        UseInAnswers = use;
        if (!use || Reading is DocumentReading.Ready or DocumentReading.NoText) return false;
        Reading = DocumentReading.Waiting;
        return true;
    }

    public void FinishReading() => Reading = DocumentReading.Ready;

    /// <summary>
    ///     Records that the file was read and has nothing written in it, which is not a failure.
    /// </summary>
    public void FindNoText() => Reading = DocumentReading.NoText;

    public void FailReading() => Reading = DocumentReading.Failed;

    public Error? Remove(DateTimeOffset now)
    {
        if (IsRemoved) return DocumentErrors.DocumentRemoved;
        RemovedAt = now;
        return null;
    }
}
