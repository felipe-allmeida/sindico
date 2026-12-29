using Azure.Identity;
using Azure.Storage.Blobs;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Sindico.Common.Files;

namespace Sindico.Common.Infrastructure.Storage;

/// <summary>
///     Chooses the <see cref="IFileStore" /> uploaded files are kept in.
/// </summary>
public static class FileStoreRegistration
{
    /// <summary>
    ///     Registers the file store: a container of Azure Blob Storage when <c>Files:BlobContainer</c> holds its
    ///     address, reached with the identity of the app and no key; otherwise the folder in <c>Files:Root</c>.
    /// </summary>
    /// <remarks>
    ///     Outside Development the folder must be set, to a disk that is backed up. In Development it defaults to
    ///     <c>var/files</c> under the content root.
    /// </remarks>
    /// <exception cref="InvalidOperationException">
    ///     Neither setting is present outside Development.
    /// </exception>
    public static IServiceCollection AddFileStore(this IServiceCollection services, IConfiguration config, IHostEnvironment env)
    {
        var blobContainer = config["Files:BlobContainer"];
        if (!string.IsNullOrWhiteSpace(blobContainer))
            return services.AddSingleton<IFileStore>(new BlobFileStore(
                new BlobContainerClient(new Uri(blobContainer), new DefaultAzureCredential())));

        var filesRoot = config["Files:Root"];
        if (string.IsNullOrWhiteSpace(filesRoot))
        {
            if (!env.IsDevelopment()) throw new InvalidOperationException("The Files:Root setting is missing.");
            filesRoot = Path.Combine(env.ContentRootPath, "var", "files");
        }

        return services.AddSingleton<IFileStore>(new DiskFileStore(filesRoot));
    }
}
