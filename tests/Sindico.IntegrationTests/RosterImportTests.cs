using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Sindico.Common.Import;
using Sindico.Identity.Domain;
using Sindico.UnitTests.Support;

namespace Sindico.IntegrationTests;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class RosterImportTests(ApiFixture api)
{
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private async Task<(HttpClient Manager, Guid CondoId)> NewCondoAsync()
    {
        var email = Mail("sindico");
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Teste", email);
        return (await api.LoginAsync(email), condoId);
    }

    private static async Task<HttpResponseMessage> SendAsync(HttpClient client, byte[]? file, string name = "lista.csv", string? part = null)
    {
        using var form = new MultipartFormDataContent();
        if (part is not null) form.Add(new StringContent(part), "part");
        if (file is not null)
        {
            var content = new ByteArrayContent(file);
            content.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("application/octet-stream");
            form.Add(content, "file", name);
        }

        return await client.PostAsync("/units/import/read", form);
    }

    private static async Task<JsonElement> JsonAsync(HttpResponseMessage response)
    {
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static async Task<string?> CodeAsync(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error_code").GetString();

    /// <summary>
    ///     Returns the lines of a preview as the site sends them back.
    /// </summary>
    private static object Lines(JsonElement preview) => new { lines = preview.GetProperty("lines"), createParts = true };

    [Fact]
    public async Task The_sample_building_enters_by_the_file_and_sending_it_again_duplicates_nobody()
    {
        var (manager, _) = await NewCondoAsync();
        var sample = Encoding.UTF8.GetBytes(RosterSample.Csv());

        var preview = await JsonAsync(await SendAsync(manager, sample, part: "Residencial"));
        var first = await JsonAsync(await manager.PostAsJsonAsync("/units/import", Lines(preview)));
        var again = await JsonAsync(await SendAsync(manager, sample, part: "Residencial"));
        var second = await JsonAsync(await manager.PostAsJsonAsync("/units/import", Lines(again)));
        var units = await manager.GetFromJsonAsync<JsonElement>("/units");
        var members = await manager.GetFromJsonAsync<JsonElement>("/members");

        Assert.Equal("Table", preview.GetProperty("source").GetString());
        Assert.Equal(RosterSample.Rows().Count, preview.GetProperty("lines").GetArrayLength());
        Assert.All(preview.GetProperty("lines").EnumerateArray(), l => Assert.False(l.GetProperty("blocked").GetBoolean() || l.GetProperty("unitExists").GetBoolean()));
        Assert.Equal((RosterSample.Units, 0, 115, 0, 121, 0, 6), Counts(first));
        Assert.All(again.GetProperty("lines").EnumerateArray(), l => Assert.True(l.GetProperty("unitExists").GetBoolean()));
        Assert.Equal((0, RosterSample.Units, 0, 115, 0, 121, 6), Counts(second));
        Assert.Equal(RosterSample.Units, units.GetArrayLength());
        Assert.All(units.EnumerateArray(), u => Assert.Equal("RESIDENCIAL", u.GetProperty("part").GetString()));
        Assert.Equal(116, members.GetArrayLength());
        var host = members.EnumerateArray().Single(m => m.GetProperty("name").GetString() == "Temporada Sul Hospedagens").GetProperty("userId").GetGuid();
        Assert.Equal(RosterSample.OperatorUnits, units.EnumerateArray().Count(u => u.GetProperty("residents").EnumerateArray().Any(r => r.GetProperty("userId").GetGuid() == host && r.GetProperty("kind").GetString() == "Operator")));
    }

    private static (int, int, int, int, int, int, int) Counts(JsonElement outcome) =>
        (outcome.GetProperty("unitsCreated").GetInt32(), outcome.GetProperty("unitsExisting").GetInt32(), outcome.GetProperty("peopleAdded").GetInt32(),
         outcome.GetProperty("peopleKnown").GetInt32(), outcome.GetProperty("linksCreated").GetInt32(), outcome.GetProperty("linksExisting").GetInt32(),
         outcome.GetProperty("peopleLeftOut").GetInt32());

    [Fact]
    public async Task The_team_corrects_the_lines_before_saving_and_the_person_signs_in_and_sees_the_units()
    {
        var (manager, _) = await NewCondoAsync();
        var email = Mail("morador");
        var phone = $"51 9{Random.Shared.Next(1000, 9999)}-{Random.Shared.Next(1000, 9999)}";
        var file = Encoding.Latin1.GetBytes($"Apto;Proprietário;E-mail;Celular\r\n;Sem Unidade;;\r\n101;João da Conceição;{email};{phone}\r\n102;;{email};\r\n103;Sem E-mail;;\r\n");

        var preview = await JsonAsync(await SendAsync(manager, file));
        var refused = await manager.PostAsJsonAsync("/units/import", Lines(preview));
        var afterRefusal = await manager.GetFromJsonAsync<JsonElement>("/units");
        var lines = preview.GetProperty("lines").EnumerateArray().ToList();
        var corrected = new { lines = lines.Select(l => new
        {
            number = l.GetProperty("number").GetString() is "" ? "104" : l.GetProperty("number").GetString(),
            name = l.GetProperty("name").GetString(), kind = l.GetProperty("kind").GetString(),
            email = l.GetProperty("name").GetString() == "Sem Unidade" ? Mail("nova") : l.GetProperty("email").GetString(),
            phone = l.GetProperty("phone").GetString(),
        }) };
        var checkedAgain = await JsonAsync(await manager.PostAsJsonAsync("/units/import/check", corrected));
        var saved = await JsonAsync(await manager.PostAsJsonAsync("/units/import", corrected));

        Assert.Equal(["Sem Unidade", "João da Conceição", "", "Sem E-mail"], lines.Select(l => l.GetProperty("name").GetString()));
        Assert.Equal([["NumberRequired", "NoEmail"], [], [], ["NoEmail"]], lines.Select(l => l.GetProperty("problems").EnumerateArray().Select(p => p.GetString()).ToArray()));
        Assert.Equal(["Owner", "Owner", "Owner", "Owner"], lines.Select(l => l.GetProperty("kind").GetString()));
        Assert.Equal((HttpStatusCode.BadRequest, "units.import_has_problems"), (refused.StatusCode, await CodeAsync(refused)));
        Assert.Empty(afterRefusal.EnumerateArray());
        Assert.DoesNotContain(checkedAgain.GetProperty("lines").EnumerateArray(), l => l.GetProperty("blocked").GetBoolean());
        Assert.Null(checkedAgain.GetProperty("source").GetString());
        Assert.Equal((4, 0, 2, 0, 3, 0, 1), Counts(saved));

        var resident = await api.LoginAsync(email);
        var mine = await resident.GetFromJsonAsync<JsonElement>("/my/units");
        Assert.Equal(["101", "102"], mine.EnumerateArray().Select(u => u.GetProperty("number").GetString()));
        Assert.Equal(HttpStatusCode.Forbidden, (await resident.GetAsync("/members")).StatusCode);
        var member = (await manager.GetFromJsonAsync<JsonElement>("/members")).EnumerateArray().Single(m => m.GetProperty("email").GetString() == email);
        Assert.Equal(("João da Conceição", "Resident"), (member.GetProperty("name").GetString(), member.GetProperty("role").GetString()));
        Assert.StartsWith("55519", member.GetProperty("phone").GetString());
    }

    [Fact]
    public async Task Only_who_registers_units_and_people_imports()
    {
        var (manager, condoId) = await NewCondoAsync();
        var (staffEmail, counselorEmail, residentEmail) = (Mail("equipe"), Mail("conselho"), Mail("morador"));
        await api.AddMemberAsync(condoId, staffEmail, Role.Staff);
        await api.AddMemberAsync(condoId, counselorEmail, Role.Counselor);
        await api.AddMemberAsync(condoId, residentEmail, Role.Resident);
        var file = Encoding.UTF8.GetBytes("Unidade\n101\n");
        var body = new { lines = new[] { new { number = "101" } } };

        foreach (var email in new[] { counselorEmail, residentEmail })
        {
            var client = await api.LoginAsync(email);
            Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(client, file)).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsJsonAsync("/units/import/check", body)).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsJsonAsync("/units/import", body)).StatusCode);
        }

        Assert.Equal(HttpStatusCode.Unauthorized, (await SendAsync(api.Anonymous(), file)).StatusCode);
        Assert.Empty((await manager.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray());
        var staff = await api.LoginAsync(staffEmail);
        Assert.Equal(HttpStatusCode.OK, (await SendAsync(staff, file)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await staff.PostAsJsonAsync("/units/import", body)).StatusCode);
        Assert.Single((await manager.GetFromJsonAsync<JsonElement>("/units")).EnumerateArray());
    }

    [Fact]
    public async Task A_file_without_known_titles_is_read_by_the_model_and_refused_when_the_model_is_off()
    {
        var (manager, _) = await NewCondoAsync();
        var email = Mail("lido");
        var file = Encoding.UTF8.GetBytes($"Relação de condôminos\n101 - Ana Almeida - {email}\n");

        api.Roster.IsConfigured = false;
        var off = await SendAsync(manager, file);
        api.Roster.IsConfigured = true;
        api.Roster.Read = text => text.Contains(email, StringComparison.Ordinal)
            ? [new RosterLine(null, null, "101", "Ana Almeida", "Owner", email, null, "confira o nome"), new RosterLine(null, null, "102", "Inventada", null, "inventada@exemplo.test", null)]
            : [];
        try
        {
            var preview = await JsonAsync(await SendAsync(manager, file, part: "Residencial"));
            var failed = await SendAsync(manager, Encoding.UTF8.GetBytes("outro texto solto\n"));

            Assert.Equal((HttpStatusCode.BadRequest, "units.import_reader_off"), (off.StatusCode, await CodeAsync(off)));
            Assert.Equal("Model", preview.GetProperty("source").GetString());
            var lines = preview.GetProperty("lines").EnumerateArray().ToList();
            Assert.Equal([["Unsure"], ["Unverified"]], lines.Select(l => l.GetProperty("problems").EnumerateArray().Select(p => p.GetString()).ToArray()));
            Assert.Equal(("RESIDENCIAL", "confira o nome", "New"), (lines[0].GetProperty("part").GetString(), lines[0].GetProperty("note").GetString(), lines[0].GetProperty("person").GetString()));
            Assert.Equal((HttpStatusCode.BadRequest, "units.import_nothing_found"), (failed.StatusCode, await CodeAsync(failed)));
        }
        finally
        {
            api.Roster.IsConfigured = false;
        }
    }

    [Fact]
    public async Task What_cannot_be_imported_is_refused_with_its_reason()
    {
        var (manager, _) = await NewCondoAsync();

        var missing = await SendAsync(manager, null, part: "Residencial");
        var empty = await SendAsync(manager, []);
        var oldExcel = await SendAsync(manager, [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1], "lista.xls");
        var picture = await SendAsync(manager, [0xFF, 0xD8, 0xFF, 0xE0, 0, 0, 0, 0, 0, 0, 0, 0], "foto.jpg");
        var workbook = await JsonAsync(await SendAsync(manager, RosterSample.Workbook(("Lojas", [["Unidade"], ["LOJA 1"]])), "lojas.xlsx"));
        var noLines = await manager.PostAsJsonAsync("/units/import", new { });
        var tooMany = await manager.PostAsJsonAsync("/units/import/check", new { lines = Enumerable.Range(1, 2001).Select(i => new { number = $"{i}" }) });
        var nothing = await JsonAsync(await manager.PostAsJsonAsync("/units/import/check", new { }));

        Assert.Equal("units.import_file_required", await CodeAsync(missing));
        Assert.Equal("units.import_file_required", await CodeAsync(empty));
        Assert.Equal("units.import_old_excel", await CodeAsync(oldExcel));
        Assert.Equal("units.import_unknown_file", await CodeAsync(picture));
        Assert.Equal("LOJA 1", workbook.GetProperty("lines")[0].GetProperty("number").GetString());
        Assert.Equal((HttpStatusCode.BadRequest, "units.import_nothing_found"), (noLines.StatusCode, await CodeAsync(noLines)));
        Assert.Equal((HttpStatusCode.BadRequest, "units.import_too_many"), (tooMany.StatusCode, await CodeAsync(tooMany)));
        Assert.Empty(nothing.GetProperty("lines").EnumerateArray());
    }
}
