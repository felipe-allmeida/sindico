using Sindico.Building;
using Sindico.Building.Domain;
using Sindico.Common.Files;

namespace Sindico.UnitTests.Building;

public class AreaPhotoTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 8, 13, 0, 0, TimeSpan.Zero);
    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0, 16, 0x4A, 0x46, 0x49, 0x46, 0, 1];
    private static readonly byte[] Pdf = "%PDF-1.7\n123"u8.ToArray();

    [Fact]
    public void A_photo_keeps_the_area_the_clean_name_the_type_found_and_the_size()
    {
        var area = Guid.CreateVersion7();

        var photo = AreaPhoto.Create(area, @"C:\fotos\bar.jpg", Jpeg, 1, Now).Value!;

        Assert.NotEqual(Guid.Empty, photo.Id);
        Assert.Equal((area, "bar.jpg", "image/jpeg", 1L, Now), (photo.AreaId, photo.FileName, photo.ContentType, photo.Size, photo.AddedAt));
    }

    [Fact]
    public void A_photo_has_to_be_an_image_with_content_of_at_most_ten_megabytes()
    {
        Assert.Equal(6, AreaPhoto.MaxPerArea);
        Assert.Equal(BuildingErrors.FileRequired, AreaPhoto.Create(Guid.Empty, "a.jpg", Jpeg, 0, Now).Error);
        Assert.True(AreaPhoto.Create(Guid.Empty, "a.jpg", Jpeg, FileRules.MaxSize, Now).IsSuccess);
        Assert.Equal(BuildingErrors.FileTooLarge, AreaPhoto.Create(Guid.Empty, "a.jpg", Jpeg, FileRules.MaxSize + 1, Now).Error);
        Assert.Equal(BuildingErrors.PhotoNotImage, AreaPhoto.Create(Guid.Empty, "a.pdf", Pdf, 10, Now).Error);
        Assert.Equal(BuildingErrors.PhotoNotImage, AreaPhoto.Create(Guid.Empty, "a.txt", "hello world!"u8, 10, Now).Error);
    }
}
