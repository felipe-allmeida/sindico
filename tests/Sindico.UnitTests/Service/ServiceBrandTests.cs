using Sindico.Common.Files;
using Sindico.Service;
using Sindico.Service.Domain;

namespace Sindico.UnitTests.Service;

public class ServiceBrandTests
{
    private static readonly DateTimeOffset Created = new(2026, 12, 16, 13, 0, 0, TimeSpan.Zero);
    private static readonly DateTimeOffset Now = Created.AddHours(1);
    private static readonly Guid Manager = Guid.CreateVersion7();
    private static readonly Guid Other = Guid.CreateVersion7();
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0];
    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0, 0, 0, 0, 0, 0, 0, 0];
    private static readonly byte[] Webp = "RIFF\0\0\0\0WEBP"u8.ToArray();
    private static readonly byte[] Pdf = "%PDF-1.7\n123"u8.ToArray();

    private static ServiceBrand New() => ServiceBrand.Create(Manager, Created);

    [Fact]
    public void A_new_brand_has_neither_a_name_nor_a_logo()
    {
        var b = New();

        Assert.NotEqual(Guid.Empty, b.Id);
        Assert.All(new object?[] { b.Name, b.LogoId, b.LogoFileName, b.LogoContentType, b.LogoSize }, Assert.Null);
        Assert.Equal((Manager, Created), (b.UpdatedByUserId, b.UpdatedAt));
    }

    [Fact]
    public void The_name_is_kept_without_spaces_around_and_an_empty_one_takes_it_out()
    {
        var b = New();

        Assert.Null(b.Rename("  Gestão Prime Condomínios ", Other, Now));
        Assert.Equal(("Gestão Prime Condomínios", Other, Now), (b.Name, b.UpdatedByUserId, b.UpdatedAt));

        Assert.Null(b.Rename("   ", Manager, Now));
        Assert.Null(b.Name);
        Assert.Null(b.Rename(null, Manager, Now));
        Assert.Null(b.Name);
    }

    [Fact]
    public void A_name_longer_than_the_limit_is_refused_and_changes_nothing()
    {
        var b = New();
        b.Rename("Antes", Manager, Created);

        Assert.Null(b.Rename(new string('a', ServiceBrand.NameMaxLength), Manager, Now));
        Assert.Equal(ServiceBrand.NameMaxLength, b.Name!.Length);

        Assert.Equal(ServiceErrors.BrandNameTooLong, b.Rename(new string('b', ServiceBrand.NameMaxLength + 1), Other, Now.AddHours(1)));
        Assert.Equal((new string('a', ServiceBrand.NameMaxLength), Manager, Now), (b.Name, b.UpdatedByUserId, b.UpdatedAt));
    }

    [Theory]
    [InlineData("png", "image/png")]
    [InlineData("jpeg", "image/jpeg")]
    [InlineData("webp", "image/webp")]
    public void A_logo_keeps_the_type_found_in_its_first_bytes_the_clean_name_and_the_size(string kind, string type)
    {
        var header = kind switch { "png" => Png, "jpeg" => Jpeg, _ => Webp };
        var b = New();

        var id = b.ChangeLogo(@"C:\marca\logo.bin", header, 2048, Other, Now).Value;

        Assert.NotEqual(Guid.Empty, id);
        Assert.Equal((id, "logo.bin", type, 2048L), (b.LogoId, b.LogoFileName, b.LogoContentType, b.LogoSize));
        Assert.Equal((Other, Now), (b.UpdatedByUserId, b.UpdatedAt));
    }

    [Fact]
    public void A_new_logo_gets_a_new_id()
    {
        var b = New();
        var first = b.ChangeLogo("a.png", Png, 10, Manager, Now).Value;

        var second = b.ChangeLogo("b.jpg", Jpeg, 20, Manager, Now).Value;

        Assert.NotEqual(first, second);
        Assert.Equal((second, "b.jpg", "image/jpeg", 20L), (b.LogoId, b.LogoFileName, b.LogoContentType, b.LogoSize));
    }

    [Fact]
    public void A_logo_has_to_be_an_image_with_content_of_at_most_ten_megabytes_and_a_refused_one_keeps_the_logo_before()
    {
        var b = New();
        var kept = b.ChangeLogo("a.png", Png, 10, Manager, Created).Value;

        Assert.Equal(ServiceErrors.LogoRequired, b.ChangeLogo("a.png", Png, 0, Other, Now).Error);
        Assert.Equal(ServiceErrors.LogoTooLarge, b.ChangeLogo("a.png", Png, FileRules.MaxSize + 1, Other, Now).Error);
        Assert.Equal(ServiceErrors.LogoTypeNotAllowed, b.ChangeLogo("a.pdf", Pdf, 10, Other, Now).Error);
        Assert.Equal(ServiceErrors.LogoTypeNotAllowed, b.ChangeLogo("a.txt", "hello world!"u8, 10, Other, Now).Error);
        Assert.Equal((kept, "a.png", Manager, Created), (b.LogoId, b.LogoFileName, b.UpdatedByUserId, b.UpdatedAt));

        Assert.True(b.ChangeLogo("max.png", Png, FileRules.MaxSize, Manager, Now).IsSuccess);
        Assert.True(b.ChangeLogo("one.png", Png, 1, Manager, Now).IsSuccess);
    }

    [Fact]
    public void Removing_the_logo_keeps_the_name_and_a_brand_without_a_logo_has_none_to_remove()
    {
        var b = New();
        b.Rename("Gestão Prime", Manager, Created);
        Assert.Equal(ServiceErrors.LogoNotFound, b.RemoveLogo(Other, Now));
        Assert.Equal((Manager, Created), (b.UpdatedByUserId, b.UpdatedAt));
        b.ChangeLogo("a.png", Png, 10, Manager, Created);

        Assert.Null(b.RemoveLogo(Other, Now));

        Assert.All(new object?[] { b.LogoId, b.LogoFileName, b.LogoContentType, b.LogoSize }, Assert.Null);
        Assert.Equal(("Gestão Prime", Other, Now), (b.Name, b.UpdatedByUserId, b.UpdatedAt));
    }
}
