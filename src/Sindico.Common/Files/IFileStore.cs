namespace Sindico.Common.Files;

/// <summary>
///     Defines where the bytes of uploaded files are kept.
/// </summary>
/// <remarks>
///     The store knows nothing about condos or permissions. The module that owns a file keeps its row in the database
///     and checks who can read it before asking the store for the bytes.
/// </remarks>
public interface IFileStore
{
    Task SaveAsync(string key, Stream content, CancellationToken ct);

    /// <summary>
    ///     Opens a stored file for reading.
    /// </summary>
    /// <param name="key">The key the file was saved with.</param>
    /// <returns>The content, or <see langword="null" /> when there is no file with this key.</returns>
    Stream? OpenRead(string key);
}

/// <summary>
///     An <see cref="IFileStore" /> that keeps the files in a folder of the machine.
/// </summary>
/// <remarks>
///     A key has only letters, digits, hyphens and forward slashes, so it never leaves the root folder.
/// </remarks>
public sealed class DiskFileStore(string root) : IFileStore
{
    public async Task SaveAsync(string key, Stream content, CancellationToken ct)
    {
        var path = PathOf(key);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        await using var file = new FileStream(path, FileMode.CreateNew, FileAccess.Write, FileShare.None);
        await content.CopyToAsync(file, ct);
    }

    public Stream? OpenRead(string key)
    {
        var path = PathOf(key);
        return File.Exists(path) ? new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read) : null;
    }

    private string PathOf(string key)
    {
        if (!IsValidKey(key)) throw new ArgumentException("The file key has characters that are not allowed.", nameof(key));
        return Path.Combine(root, key.Replace('/', Path.DirectorySeparatorChar));
    }

    public static bool IsValidKey(string key) =>
        key.Length is > 0 and <= 200
        && key[0] != '/' && key[^1] != '/' && !key.Contains("//", StringComparison.Ordinal)
        && key.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '/');
}
