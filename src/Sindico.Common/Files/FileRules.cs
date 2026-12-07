namespace Sindico.Common.Files;

/// <summary>
///     Provides the rules every uploaded file follows, whichever module keeps it.
/// </summary>
/// <remarks>
///     Only PDF, JPEG, PNG and WebP are accepted. The content type comes from the first bytes of the file, never from
///     what the browser declares.
/// </remarks>
public static class FileRules
{
    public const int NameMaxLength = 120;
    public const long MaxSize = 10 * 1024 * 1024;

    /// <summary>
    ///     The number of leading bytes <see cref="DetectType" /> needs.
    /// </summary>
    public const int HeaderLength = 12;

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
