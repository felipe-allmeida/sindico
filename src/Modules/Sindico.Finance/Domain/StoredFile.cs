using Sindico.Common.Audit;
using Sindico.Common.Files;
using Sindico.Common.Results;
using Sindico.Common.Tenancy;

namespace Sindico.Finance.Domain;

/// <summary>
///     Represents a file uploaded as a receipt or as a quote.
/// </summary>
/// <remarks>
///     The row keeps what the file is; the bytes are in the file store under <see cref="StorageKey" />. The content
///     type comes from the first bytes of the file, never from what the browser declares.
/// </remarks>
public sealed class StoredFile : ITenantOwned, IChangeTracked
{
    public const int NameMaxLength = FileRules.NameMaxLength;
    public const long MaxSize = FileRules.MaxSize;

    public const int HeaderLength = FileRules.HeaderLength;

    private StoredFile() { }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public string Name { get; private set; } = "";
    public string ContentType { get; private set; } = "";
    public long Size { get; private set; }
    public Guid UploadedByUserId { get; private set; }
    public DateTimeOffset UploadedAt { get; private set; }

    public static Result<StoredFile> Create(string? name, ReadOnlySpan<byte> header, long size, Guid uploadedBy, DateTimeOffset now)
    {
        if (size <= 0) return FinanceErrors.FileRequired;
        if (size > MaxSize) return FinanceErrors.FileTooLarge;
        if (DetectType(header) is not { } type) return FinanceErrors.FileTypeNotAllowed;
        return new StoredFile
        {
            Id = Guid.CreateVersion7(), Name = CleanName(name), ContentType = type, Size = size,
            UploadedByUserId = uploadedBy, UploadedAt = now,
        };
    }

    public static string StorageKey(Guid condoId, Guid fileId) => FileRules.StorageKey(condoId, fileId);

    public static string? DetectType(ReadOnlySpan<byte> header) => FileRules.DetectType(header);

    public static string CleanName(string? name) => FileRules.CleanName(name);
}
