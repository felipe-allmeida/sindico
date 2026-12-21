namespace Sindico.Common.Files;

/// <summary>
///     Tells which stored files a module keeps a row for, in the condo of the current scope.
/// </summary>
/// <remarks>
///     Every module that saves files in the <see cref="IFileStore" /> implements it. The daily check of the store
///     reports a file that no module claims, without deleting it: a module left out of the check would otherwise
///     lose its files.
/// </remarks>
public interface IFileOwner
{
    /// <summary>
    ///     Returns the identifiers, among the given ones, of the files this module keeps.
    /// </summary>
    Task<IReadOnlyCollection<Guid>> KeepsAsync(IReadOnlyCollection<Guid> fileIds, CancellationToken ct);
}

/// <summary>
///     Gives the files of a module that nobody needs any more, in the condo of the current scope.
/// </summary>
/// <remarks>
///     The daily check of the store deletes their bytes first and then calls <see cref="ForgetAsync" />, so a check
///     stopped halfway leaves rows whose bytes are gone, never bytes without a row. The check visits the condos that
///     have files in the store, so those rows are finished by the next check of a condo that still has any file.
/// </remarks>
public interface IExpiringFiles
{
    /// <summary>
    ///     Returns the files that expired, by the clock of the server.
    /// </summary>
    Task<IReadOnlyList<Guid>> ExpiredAsync(CancellationToken ct);

    /// <summary>
    ///     Removes the rows of files whose bytes were deleted.
    /// </summary>
    Task ForgetAsync(IReadOnlyCollection<Guid> fileIds, CancellationToken ct);
}
