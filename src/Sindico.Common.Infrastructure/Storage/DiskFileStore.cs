using Sindico.Common.Files;

namespace Sindico.Common.Infrastructure.Storage;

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
