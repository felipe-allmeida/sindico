using Azure.Storage.Blobs;
using Sindico.Common.Files;

namespace Sindico.Common.Infrastructure.Storage;

/// <summary>
///     An <see cref="IFileStore" /> that keeps the files in a container of Azure Blob Storage.
/// </summary>
/// <remarks>
///     The key is the name of the blob, checked by the same rule as the folder on disk. A file is never written
///     over: saving a key that already exists fails, as it does on disk.
/// </remarks>
public sealed class BlobFileStore(BlobContainerClient container) : IFileStore
{
    public async Task SaveAsync(string key, Stream content, CancellationToken ct) =>
        await container.GetBlobClient(Checked(key)).UploadAsync(content, overwrite: false, ct);

    public Stream? OpenRead(string key)
    {
        var blob = container.GetBlobClient(Checked(key));
        return blob.Exists().Value ? blob.OpenRead() : null;
    }

    public async Task DeleteAsync(string key, CancellationToken ct) =>
        await container.GetBlobClient(Checked(key)).DeleteIfExistsAsync(cancellationToken: ct);

    public async IAsyncEnumerable<StoredKey> ListAsync([System.Runtime.CompilerServices.EnumeratorCancellation] CancellationToken ct)
    {
        await foreach (var blob in container.GetBlobsAsync(cancellationToken: ct))
            if (DiskFileStore.IsValidKey(blob.Name))
                yield return new StoredKey(blob.Name, blob.Properties.LastModified ?? blob.Properties.CreatedOn ?? DateTimeOffset.MinValue);
    }

    private static string Checked(string key) =>
        DiskFileStore.IsValidKey(key) ? key : throw new ArgumentException("The file key has characters that are not allowed.", nameof(key));
}
