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
