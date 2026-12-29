using System.Text;
using Sindico.Common.Files;
using Sindico.Common.Infrastructure.Storage;
using Sindico.Finance;
using Sindico.Finance.Domain;

namespace Sindico.UnitTests.Finance;

public class StoredFileTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 7, 13, 0, 0, TimeSpan.Zero);
    private static readonly Guid Staff = Guid.CreateVersion7();
    private static readonly byte[] Pdf = Encoding.ASCII.GetBytes("%PDF-1.7\n1 0");
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13];
    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0, 16, 0x4A, 0x46, 0x49, 0x46, 0, 1];
    private static readonly byte[] Webp = [.. "RIFF"u8, 1, 2, 3, 4, .. "WEBP"u8];

    [Fact]
    public void The_type_comes_from_the_first_bytes()
    {
        Assert.Equal("application/pdf", StoredFile.DetectType(Pdf));
        Assert.Equal("image/png", StoredFile.DetectType(Png));
        Assert.Equal("image/jpeg", StoredFile.DetectType(Jpeg));
        Assert.Equal("image/webp", StoredFile.DetectType(Webp));
        Assert.Equal(12, StoredFile.HeaderLength);
    }

    [Fact]
    public void Other_content_is_not_recognized()
    {
        Assert.Null(StoredFile.DetectType([]));
        Assert.Null(StoredFile.DetectType("<html><script>"u8));
        Assert.Null(StoredFile.DetectType("MZ\0\0\0\0\0\0\0\0\0\0"u8));
        Assert.Null(StoredFile.DetectType("%PDF"u8));
        Assert.Null(StoredFile.DetectType([.. "RIFF"u8, 1, 2, 3, 4, .. "WAVE"u8]));
        Assert.Null(StoredFile.DetectType([.. "RIFF"u8, 1, 2, 3, 4, .. "WEB"u8]));
        Assert.Null(StoredFile.DetectType([0x89, 0x50, 0x4E, 0x47]));
        Assert.Null(StoredFile.DetectType([0xFF, 0xD8]));
    }

    [Fact]
    public void A_file_keeps_its_name_type_size_and_who_sent_it()
    {
        var file = StoredFile.Create("nota fiscal.pdf", Pdf, 2048, Staff, Now).Value!;

        Assert.Equal(("nota fiscal.pdf", "application/pdf", 2048L, Staff, Now),
            (file.Name, file.ContentType, file.Size, file.UploadedByUserId, file.UploadedAt));
        Assert.NotEqual(Guid.Empty, file.Id);
    }

    [Fact]
    public void A_file_that_is_empty_too_large_or_of_another_type_is_refused()
    {
        Assert.Equal(FinanceErrors.FileRequired, StoredFile.Create("a.pdf", Pdf, 0, Staff, Now).Error);
        Assert.Equal(FinanceErrors.FileTooLarge, StoredFile.Create("a.pdf", Pdf, StoredFile.MaxSize + 1, Staff, Now).Error);
        Assert.True(StoredFile.Create("a.pdf", Pdf, StoredFile.MaxSize, Staff, Now).IsSuccess);
        Assert.Equal(FinanceErrors.FileTypeNotAllowed, StoredFile.Create("a.pdf", "<html>"u8, 10, Staff, Now).Error);
        Assert.Equal(10 * 1024 * 1024, StoredFile.MaxSize);
    }

    [Theory]
    [InlineData("nota.pdf", "nota.pdf")]
    [InlineData(@"C:\Users\Ana\nota.pdf", "nota.pdf")]
    [InlineData("../../etc/passwd", "passwd")]
    [InlineData("  nota.pdf  ", "nota.pdf")]
    [InlineData("no\"ta\r\n.pdf", "nota.pdf")]
    [InlineData("", "file")]
    [InlineData(null, "file")]
    [InlineData("pasta/", "file")]
    public void A_name_loses_folders_quotes_and_control_characters(string? given, string expected)
    {
        Assert.Equal(expected, StoredFile.CleanName(given));
    }

    [Fact]
    public void A_long_name_is_cut()
    {
        Assert.Equal(120, StoredFile.CleanName(new string('a', 300)).Length);
        Assert.Equal(new string('a', 120), StoredFile.CleanName(new string('a', 120)));
    }

    [Fact]
    public void The_storage_key_is_the_condo_and_the_file_and_is_always_valid()
    {
        var (condo, file) = (Guid.CreateVersion7(), Guid.CreateVersion7());

        var key = StoredFile.StorageKey(condo, file);

        Assert.Equal($"{condo:N}/{file:N}", key);
        Assert.True(DiskFileStore.IsValidKey(key));
    }

    [Theory]
    [InlineData("")]
    [InlineData("../a")]
    [InlineData("a/../b")]
    [InlineData("/a")]
    [InlineData("a/")]
    [InlineData("a//b")]
    [InlineData(@"a\b")]
    [InlineData("a:b")]
    [InlineData("a b")]
    public void A_key_that_could_leave_the_folder_is_refused(string key)
    {
        Assert.False(DiskFileStore.IsValidKey(key));
        Assert.Throws<ArgumentException>(() => new DiskFileStore(Path.GetTempPath()).OpenRead(key));
    }

    [Fact]
    public void A_key_longer_than_the_limit_is_refused()
    {
        Assert.True(DiskFileStore.IsValidKey(new string('a', 200)));
        Assert.False(DiskFileStore.IsValidKey(new string('a', 201)));
    }

    [Fact]
    public async Task The_disk_store_gives_back_what_was_saved_and_never_overwrites()
    {
        var root = Path.Combine(Path.GetTempPath(), "sindico-tests-" + Guid.NewGuid().ToString("N"));
        var store = new DiskFileStore(root);
        try
        {
            await store.SaveAsync("a/b", new MemoryStream(Pdf), CancellationToken.None);

            using (var read = store.OpenRead("a/b")!)
            {
                var copy = new MemoryStream();
                await read.CopyToAsync(copy);
                Assert.Equal(Pdf, copy.ToArray());
            }

            Assert.Null(store.OpenRead("a/c"));
            await Assert.ThrowsAsync<IOException>(() => store.SaveAsync("a/b", new MemoryStream(Png), CancellationToken.None));
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    [Fact]
    public async Task The_disk_store_lists_its_files_with_when_they_were_saved_and_deletes_them()
    {
        var root = Path.Combine(Path.GetTempPath(), "sindico-tests-" + Guid.NewGuid().ToString("N"));
        var store = new DiskFileStore(root);
        var (condo, file) = (Guid.NewGuid(), Guid.NewGuid());
        var key = StoredFile.StorageKey(condo, file);
        var empty = await store.ListAsync(CancellationToken.None).ToListAsync();
        try
        {
            await store.SaveAsync(key, new MemoryStream(Pdf), CancellationToken.None);
            await store.SaveAsync("other/x", new MemoryStream(Png), CancellationToken.None);
            var saved = new DateTimeOffset(2026, 12, 1, 10, 0, 0, TimeSpan.Zero);
            File.SetLastWriteTimeUtc(Path.Combine(root, $"{condo:N}", $"{file:N}"), saved.UtcDateTime);

            var listed = await store.ListAsync(CancellationToken.None).ToListAsync();
            await store.DeleteAsync(key, CancellationToken.None);
            await store.DeleteAsync(key, CancellationToken.None);

            Assert.Empty(empty);
            Assert.Equal([key, "other/x"], listed.Select(f => f.Key).Order(StringComparer.Ordinal));
            var mine = listed.Single(f => f.Key == key);
            Assert.Equal(saved, mine.SavedAt);
            Assert.Equal((condo, file), mine.Parts());
            Assert.Null(listed.Single(f => f.Key == "other/x").Parts());
            Assert.Null(store.OpenRead(key));
            Assert.Equal(["other/x"], (await store.ListAsync(CancellationToken.None).ToListAsync()).Select(f => f.Key));
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    [Fact]
    public async Task The_disk_store_stops_listing_when_asked_to()
    {
        var root = Path.Combine(Path.GetTempPath(), $"sindico-files-{Guid.NewGuid():N}");
        var store = new DiskFileStore(root);
        using var stop = new CancellationTokenSource();
        try
        {
            await store.SaveAsync(StoredFile.StorageKey(Guid.NewGuid(), Guid.NewGuid()), new MemoryStream(Pdf), CancellationToken.None);
            await stop.CancelAsync();

            await Assert.ThrowsAnyAsync<OperationCanceledException>(async () => await store.ListAsync(stop.Token).ToListAsync());
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    [Theory]
    [InlineData("a/b/c")]
    [InlineData("a")]
    [InlineData("not-a-guid/also-not")]
    public void A_key_not_made_of_a_condo_and_a_file_has_no_parts(string key) =>
        Assert.Null(new StoredKey(key, DateTimeOffset.MinValue).Parts());
}
