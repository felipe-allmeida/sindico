using System.Text;
using Azure;
using Azure.Storage.Blobs;
using Sindico.Api.Startup;
using Testcontainers.Azurite;

namespace Sindico.IntegrationTests;

/// <summary>
///     Runs the blob store against Azurite, the local stand-in for Azure Blob Storage.
/// </summary>
[Trait("Category", "Integration")]
public sealed class BlobFileStoreTests : IAsyncLifetime
{
    // The emulator can be older than the client library, so it does not check the API version.
    private readonly AzuriteContainer _azurite = new AzuriteBuilder("mcr.microsoft.com/azure-storage/azurite:3.35.0")
        .WithCommand("--skipApiVersionCheck").Build();
    private BlobFileStore _store = null!;

    public async Task InitializeAsync()
    {
        await _azurite.StartAsync();
        var container = new BlobContainerClient(_azurite.GetConnectionString(), "files");
        await container.CreateAsync();
        _store = new BlobFileStore(container);
    }

    public async Task DisposeAsync() => await _azurite.DisposeAsync();

    [Fact]
    public async Task A_saved_file_is_read_back_byte_for_byte_under_its_key()
    {
        var bytes = Encoding.UTF8.GetBytes("receipt of the elevator maintenance");

        await _store.SaveAsync("condo-1/file-1", new MemoryStream(bytes), CancellationToken.None);

        await using var read = _store.OpenRead("condo-1/file-1");
        Assert.NotNull(read);
        using var copy = new MemoryStream();
        await read.CopyToAsync(copy);
        Assert.Equal(bytes, copy.ToArray());
    }

    [Fact]
    public void A_key_that_was_never_saved_opens_as_nothing() =>
        Assert.Null(_store.OpenRead("condo-1/missing"));

    [Fact]
    public async Task Saving_over_an_existing_key_fails_and_keeps_the_first_file()
    {
        await _store.SaveAsync("condo-1/once", new MemoryStream([1, 2, 3]), CancellationToken.None);

        await Assert.ThrowsAsync<RequestFailedException>(() =>
            _store.SaveAsync("condo-1/once", new MemoryStream([9]), CancellationToken.None));

        await using var read = _store.OpenRead("condo-1/once");
        Assert.Equal(3, read!.Length);
    }

    [Theory]
    [InlineData("../outside")]
    [InlineData("/leading")]
    [InlineData("with space")]
    [InlineData("")]
    public async Task A_key_with_characters_that_are_not_allowed_is_refused(string key)
    {
        await Assert.ThrowsAsync<ArgumentException>(() => _store.SaveAsync(key, new MemoryStream([1]), CancellationToken.None));
        Assert.Throws<ArgumentException>(() => _store.OpenRead(key));
    }
}
