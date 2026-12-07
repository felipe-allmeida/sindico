using Sindico.Common.Audit;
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
    public const int NameMaxLength = 120;
    public const long MaxSize = 10 * 1024 * 1024;

    /// <summary>
    ///     The number of leading bytes <see cref="DetectType" /> needs.
    /// </summary>
    public const int HeaderLength = 12;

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

    /// <summary>
    ///     Returns the key of a file in the file store.
    /// </summary>
    public static string StorageKey(Guid condoId, Guid fileId) => $"{condoId:N}/{fileId:N}";

    /// <summary>
    ///     Returns the content type of a file from its first bytes.
    /// </summary>
    /// <param name="header">The first bytes of the file.</param>
    /// <returns>The content type, or <see langword="null" /> when the file is not a PDF, JPEG, PNG or WebP.</returns>
    public static string? DetectType(ReadOnlySpan<byte> header)
    {
        if (header.StartsWith("%PDF-"u8)) return "application/pdf";
        if (header.StartsWith((ReadOnlySpan<byte>)[0xFF, 0xD8, 0xFF])) return "image/jpeg";
        if (header.StartsWith((ReadOnlySpan<byte>)[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])) return "image/png";
        if (header.Length >= 12 && header.StartsWith("RIFF"u8) && header[8..12].SequenceEqual("WEBP"u8)) return "image/webp";
        return null;
    }

    /// <summary>
    ///     Returns a file name without folders or control characters, cut to the maximum length.
    /// </summary>
    public static string CleanName(string? name)
    {
        var last = (name ?? "").Split('/', '\\')[^1];
        var clean = new string([.. last.Where(c => !char.IsControl(c) && c != '"')]).Trim();
        if (clean.Length == 0) return "file";
        return clean.Length <= NameMaxLength ? clean : clean[..NameMaxLength].Trim();
    }
}
