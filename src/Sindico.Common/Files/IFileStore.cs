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

    /// <summary>
    ///     Deletes a stored file. A key with no file is not an error.
    /// </summary>
    Task DeleteAsync(string key, CancellationToken ct);

    /// <summary>
    ///     Lists every stored file, with the moment it was saved.
    /// </summary>
    IAsyncEnumerable<StoredKey> ListAsync(CancellationToken ct);
}

/// <summary>
///     Represents a file in the file store.
/// </summary>
/// <param name="Key">The key the file was saved with.</param>
/// <param name="SavedAt">When the store received it.</param>
public sealed record StoredKey(string Key, DateTimeOffset SavedAt)
{
    /// <summary>
    ///     Reads the condo and the file of a key made by <see cref="FileRules.StorageKey" />.
    /// </summary>
    /// <returns>The two identifiers, or <see langword="null" /> when the key has another shape.</returns>
    public (Guid CondoId, Guid FileId)? Parts() =>
        Key.Split('/') is [var condo, var file] && Guid.TryParseExact(condo, "N", out var c) && Guid.TryParseExact(file, "N", out var f)
            ? (c, f)
            : null;
}

/// <summary>
///     An <see cref="IFileStore" /> that keeps the files in a folder of the machine.
/// </summary>
/// <remarks>
///     A key has only letters, digits, hyphens and forward slashes, so it never leaves the root folder.
/// </remarks>
public sealed class DiskFileStore(string root) : IFileStore
{
    public Task DeleteAsync(string key, CancellationToken ct)
    {
        File.Delete(PathOf(key));
        return Task.CompletedTask;
    }

    public IAsyncEnumerable<StoredKey> ListAsync(CancellationToken ct) => Keys(ct).ToAsyncEnumerable();

    private IEnumerable<StoredKey> Keys(CancellationToken ct)
    {
        if (!Directory.Exists(root)) yield break;
        foreach (var path in Directory.EnumerateFiles(root, "*", SearchOption.AllDirectories))
        {
            ct.ThrowIfCancellationRequested();
            var key = Path.GetRelativePath(root, path).Replace(Path.DirectorySeparatorChar, '/');
            if (IsValidKey(key)) yield return new StoredKey(key, new DateTimeOffset(File.GetLastWriteTimeUtc(path), TimeSpan.Zero));
        }
    }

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
