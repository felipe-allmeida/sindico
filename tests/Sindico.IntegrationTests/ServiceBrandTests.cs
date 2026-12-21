using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Sindico.Identity.Domain;

namespace Sindico.IntegrationTests;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class ServiceBrandTests(ApiFixture api)
{
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3, 4, 5, 6, 7, 8];
    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0, 16, 0x4A, 0x46, 0x49, 0x46, 0, 1, 9, 9];

    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private async Task<(HttpClient Manager, HttpClient Staff, HttpClient Resident)> NewCondoAsync()
    {
        var (manager, staff, resident) = (Mail("sindico"), Mail("equipe"), Mail("morador"));
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Marca", manager);
        await api.AddMemberAsync(condoId, staff, Role.Staff);
        await api.AddMemberAsync(condoId, resident, Role.Resident);
        return (await api.LoginAsync(manager), await api.LoginAsync(staff), await api.LoginAsync(resident));
    }

    private static async Task<HttpResponseMessage> LogoAsync(HttpClient client, byte[] bytes, string name = "logo.png")
    {
        var part = new ByteArrayContent(bytes);
        part.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        using var form = new MultipartFormDataContent { { part, "file", name } };
        return await client.PostAsync("/service/brand/logo", form);
    }

    private static async Task<Guid> LogoIdOf(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("logo").GetProperty("id").GetGuid();
    }

    private static async Task<string?> CodeOf(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString();

    private static async Task<(string? Name, JsonElement Logo)> BrandOf(HttpClient client)
    {
        var json = await client.GetFromJsonAsync<JsonElement>("/service/brand");
        return (json.GetProperty("name").GetString(), json.GetProperty("logo"));
    }

    [Fact]
    public async Task A_condo_starts_without_a_brand_and_everyone_reads_it()
    {
        var (manager, _, resident) = await NewCondoAsync();

        var (name, logo) = await BrandOf(resident);

        Assert.Null(name);
        Assert.Equal(JsonValueKind.Null, logo.ValueKind);
        Assert.Equal(JsonValueKind.Null, (await BrandOf(manager)).Logo.ValueKind);
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonymous().GetAsync("/service/brand")).StatusCode);
    }

    [Fact]
    public async Task The_manager_sends_a_name_and_a_logo_and_every_person_of_the_condo_reads_them()
    {
        var (manager, _, resident) = await NewCondoAsync();

        var renamed = await manager.PutAsJsonAsync("/service/brand", new { name = "  Gestão Prime Condomínios " });
        var logo = await LogoIdOf(await LogoAsync(manager, Png, @"C:\marca\logo.png"));
        var (name, listed) = await BrandOf(resident);
        var download = await resident.GetAsync($"/service/brand/logo/{logo}");

        Assert.Equal(HttpStatusCode.OK, renamed.StatusCode);
        Assert.Equal("Gestão Prime Condomínios", name);
        Assert.Equal((logo, "logo.png", "image/png", (long)Png.Length), (
            listed.GetProperty("id").GetGuid(), listed.GetProperty("fileName").GetString(), listed.GetProperty("contentType").GetString(),
            listed.GetProperty("size").GetInt64()));
        Assert.Equal(HttpStatusCode.OK, download.StatusCode);
        Assert.Equal("image/png", download.Content.Headers.ContentType?.MediaType);
        Assert.Equal("nosniff", download.Headers.GetValues("X-Content-Type-Options").Single());
        Assert.Equal(Png, await download.Content.ReadAsByteArrayAsync());
    }

    [Fact]
    public async Task A_new_logo_takes_the_place_of_the_old_one_and_a_removed_logo_is_not_read_again()
    {
        var (manager, _, resident) = await NewCondoAsync();
        await manager.PutAsJsonAsync("/service/brand", new { name = "Gestão Prime" });
        var first = await LogoIdOf(await LogoAsync(manager, Png));

        var second = await LogoIdOf(await LogoAsync(manager, Jpeg, "logo.jpg"));
        var old = await resident.GetAsync($"/service/brand/logo/{first}");
        var current = await resident.GetAsync($"/service/brand/logo/{second}");
        var removed = await manager.DeleteAsync("/service/brand/logo");
        var (name, logo) = await BrandOf(resident);
        var afterRemoval = await resident.GetAsync($"/service/brand/logo/{second}");
        var removedTwice = await manager.DeleteAsync("/service/brand/logo");

        Assert.NotEqual(first, second);
        Assert.Equal((HttpStatusCode.NotFound, "service.logo_not_found"), (old.StatusCode, await CodeOf(old)));
        Assert.Equal("image/jpeg", current.Content.Headers.ContentType?.MediaType);
        Assert.Equal(Jpeg, await current.Content.ReadAsByteArrayAsync());
        Assert.Equal(HttpStatusCode.OK, removed.StatusCode);
        Assert.Equal(("Gestão Prime", JsonValueKind.Null), (name, logo.ValueKind));
        Assert.Equal(HttpStatusCode.NotFound, afterRemoval.StatusCode);
        Assert.Equal((HttpStatusCode.NotFound, "service.logo_not_found"), (removedTwice.StatusCode, await CodeOf(removedTwice)));
    }

    [Fact]
    public async Task A_logo_that_is_not_an_image_or_a_name_too_long_is_refused_and_changes_nothing()
    {
        var (manager, _, _) = await NewCondoAsync();
        await manager.PutAsJsonAsync("/service/brand", new { name = "Gestão Prime" });
        var kept = await LogoIdOf(await LogoAsync(manager, Png));

        var pdf = await LogoAsync(manager, Encoding.ASCII.GetBytes("%PDF-1.7 not a logo"), "logo.pdf");
        var empty = await LogoAsync(manager, [], "logo.png");
        var noFile = await manager.PostAsync("/service/brand/logo", new MultipartFormDataContent { { new StringContent("x"), "other" } });
        var longName = await manager.PutAsJsonAsync("/service/brand", new { name = new string('a', 121) });
        var (name, logo) = await BrandOf(manager);

        Assert.Equal((HttpStatusCode.BadRequest, "service.logo_type_not_allowed"), (pdf.StatusCode, await CodeOf(pdf)));
        Assert.Equal((HttpStatusCode.BadRequest, "service.logo_required"), (empty.StatusCode, await CodeOf(empty)));
        Assert.Equal((HttpStatusCode.BadRequest, "service.logo_required"), (noFile.StatusCode, await CodeOf(noFile)));
        Assert.Equal((HttpStatusCode.BadRequest, "service.brand_name_too_long"), (longName.StatusCode, await CodeOf(longName)));
        Assert.Equal(("Gestão Prime", kept), (name, logo.GetProperty("id").GetGuid()));
    }

    [Fact]
    public async Task Only_the_manager_changes_the_brand()
    {
        var (manager, staff, resident) = await NewCondoAsync();
        var logo = await LogoIdOf(await LogoAsync(manager, Png));

        foreach (var client in new[] { staff, resident })
        {
            Assert.Equal(HttpStatusCode.Forbidden, (await client.PutAsJsonAsync("/service/brand", new { name = "Outra" })).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await LogoAsync(client, Png)).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await client.DeleteAsync("/service/brand/logo")).StatusCode);
        }

        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonymous().GetAsync($"/service/brand/logo/{logo}")).StatusCode);
        var (name, listed) = await BrandOf(staff);
        Assert.Null(name);
        Assert.Equal(logo, listed.GetProperty("id").GetGuid());
    }

    [Fact]
    public async Task The_brand_of_one_condo_does_not_reach_another()
    {
        var (manager, _, _) = await NewCondoAsync();
        var (other, _, otherResident) = await NewCondoAsync();
        await manager.PutAsJsonAsync("/service/brand", new { name = "Gestão Prime" });
        var logo = await LogoIdOf(await LogoAsync(manager, Png));

        var (name, listed) = await BrandOf(otherResident);
        var download = await other.GetAsync($"/service/brand/logo/{logo}");
        var removed = await other.DeleteAsync("/service/brand/logo");
        await other.PutAsJsonAsync("/service/brand", new { name = "Outra Gestão" });

        Assert.Null(name);
        Assert.Equal(JsonValueKind.Null, listed.ValueKind);
        Assert.Equal((HttpStatusCode.NotFound, "service.logo_not_found"), (download.StatusCode, await CodeOf(download)));
        Assert.Equal(HttpStatusCode.NotFound, removed.StatusCode);
        Assert.Equal("Gestão Prime", (await BrandOf(manager)).Name);
        Assert.Equal(HttpStatusCode.OK, (await manager.GetAsync($"/service/brand/logo/{logo}")).StatusCode);
    }
}
