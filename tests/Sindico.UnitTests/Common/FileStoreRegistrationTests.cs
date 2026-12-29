using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Sindico.Common.Files;
using Sindico.Common.Infrastructure.Storage;
using Sindico.UnitTests.Support;

namespace Sindico.UnitTests.Common;

public class FileStoreRegistrationTests
{
    private static IFileStore Store(string environment, string contentRoot, string? blobContainer = null, string? filesRoot = null)
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["Files:BlobContainer"] = blobContainer, ["Files:Root"] = filesRoot })
            .Build();

        return new ServiceCollection().AddFileStore(config, new StubHostEnvironment(environment, contentRoot))
            .BuildServiceProvider().GetRequiredService<IFileStore>();
    }

    private static string TempFolder() => Path.Combine(Path.GetTempPath(), "sindico-tests-" + Guid.NewGuid().ToString("N"));

    private static async Task AssertSavesUnderAsync(IFileStore store, string folder)
    {
        try
        {
            await store.SaveAsync("a/b", new MemoryStream([1, 2, 3]), CancellationToken.None);

            Assert.Equal([1, 2, 3], await File.ReadAllBytesAsync(Path.Combine(folder, "a", "b")));
        }
        finally
        {
            if (Directory.Exists(folder)) Directory.Delete(folder, recursive: true);
        }
    }

    [Theory]
    [InlineData("Development")]
    [InlineData("Production")]
    public void With_the_address_of_a_container_the_files_go_to_blob_storage(string environment)
    {
        var store = Store(environment, TempFolder(), blobContainer: "https://conta.blob.core.windows.net/files", filesRoot: TempFolder());

        Assert.IsType<BlobFileStore>(store);
    }

    [Theory]
    [InlineData("Development")]
    [InlineData("Production")]
    public async Task Without_a_container_the_files_go_to_the_configured_folder(string environment)
    {
        var folder = TempFolder();

        var store = Store(environment, TempFolder(), blobContainer: "  ", filesRoot: folder);

        Assert.IsType<DiskFileStore>(store);
        await AssertSavesUnderAsync(store, folder);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("  ")]
    public async Task In_development_without_a_folder_the_files_go_under_the_content_root(string? filesRoot)
    {
        var contentRoot = TempFolder();

        var store = Store(Environments.Development, contentRoot, filesRoot: filesRoot);

        try
        {
            await AssertSavesUnderAsync(store, Path.Combine(contentRoot, "var", "files"));
        }
        finally
        {
            if (Directory.Exists(contentRoot)) Directory.Delete(contentRoot, recursive: true);
        }
    }

    [Theory]
    [InlineData("Production")]
    [InlineData("Staging")]
    public void Outside_development_a_missing_folder_stops_the_application(string environment)
    {
        var failure = Assert.Throws<InvalidOperationException>(() => Store(environment, TempFolder()));

        Assert.Contains("Files:Root", failure.Message);
    }
}
