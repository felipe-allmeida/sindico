using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Common.Audit;
using Sindico.Common.Tenancy;
using Sindico.Conversation.Domain;
using Sindico.Persistence;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Sindico.IntegrationTests.PersonalData;

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class PersonalDataAccessTests(ApiFixture api)
{
    private static string Mail(string who) => $"{who}-{Guid.NewGuid():N}@exemplo.test";

    private sealed record Read(Guid? Actor, string Source, string Resource, Guid ResourceId, string Fields);

    private static async Task<List<Read>> ReadsAsync(HttpClient manager) =>
        [.. (await manager.GetFromJsonAsync<JsonElement>("/audit/access-log?pageSize=100")).GetProperty("items").EnumerateArray().Select(e => new Read(
            e.GetProperty("actorUserId").ValueKind == JsonValueKind.Null ? null : e.GetProperty("actorUserId").GetGuid(),
            e.GetProperty("source").GetString()!, e.GetProperty("resource").GetString()!, e.GetProperty("resourceId").GetGuid(),
            e.GetProperty("fields").GetString()!))];

    private static async Task<Guid> AddAsync(HttpClient manager, string name, string email, string role, string? phone = null)
    {
        var response = await manager.PostAsJsonAsync("/members", new { name, email, role, phone });
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("userId").GetGuid();
    }

    private async Task SayAsync(Guid condoId, Guid userId, string text, ChatOutcome outcome = ChatOutcome.None)
    {
        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        db.Add(new ChatMessage(userId, true, text, 0, api.Clock.GetUtcNow(), outcome));
        await db.SaveChangesAsync();
    }

    [Fact]
    public async Task The_list_of_people_records_one_read_with_the_fields_seen_and_not_one_for_each_person()
    {
        var managerEmail = Mail("dona");
        var (condoId, managerId) = await api.RegisterCondoAsync("Edifício das Pessoas", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        await AddAsync(manager, "Ana", Mail("ana"), "Resident", "51 98111-0001");
        await AddAsync(manager, "Beto", Mail("beto"), "Resident");
        await AddAsync(manager, "Caio", Mail("caio"), "Counselor");

        var people = await manager.GetFromJsonAsync<JsonElement>("/members");

        Assert.Equal(4, people.GetArrayLength());
        Assert.Equal([new Read(managerId, "api", AccessRecords.MemberList, condoId, "email,name,phone")], await ReadsAsync(manager));
    }

    [Fact]
    public async Task Opening_the_record_of_a_person_records_whose_it_was()
    {
        var (managerEmail, anaEmail) = (Mail("dona"), Mail("ana"));
        var (_, managerId) = await api.RegisterCondoAsync("Edifício do Cadastro", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        var ana = await AddAsync(manager, "Ana", anaEmail, "Resident", "51 98111-0002");

        var person = await manager.GetFromJsonAsync<JsonElement>($"/members/{ana}");
        var nobody = await manager.GetAsync($"/members/{Guid.NewGuid()}");

        Assert.Equal((ana, "Ana", anaEmail, "Resident"),
            (person.GetProperty("userId").GetGuid(), person.GetProperty("name").GetString(), person.GetProperty("email").GetString(), person.GetProperty("role").GetString()));
        Assert.False(string.IsNullOrEmpty(person.GetProperty("phone").GetString()));
        Assert.Equal(HttpStatusCode.NotFound, nobody.StatusCode);
        Assert.Equal([new Read(managerId, "api", AccessRecords.Member, ana, "email,name,phone")], await ReadsAsync(manager));
    }

    [Fact]
    public async Task Who_opens_their_own_data_leaves_no_record()
    {
        var managerEmail = Mail("dona");
        var (condoId, managerId) = await api.RegisterCondoAsync("Edifício de Uma Pessoa", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        await SayAsync(condoId, managerId, "Qual o horário da piscina?", ChatOutcome.NoAnswer);

        Assert.Equal(HttpStatusCode.OK, (await manager.GetAsync("/me")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await manager.PutAsJsonAsync("/me", new { name = "Dona", phone = "51 98111-0003" })).StatusCode);
        Assert.Equal(1, (await manager.GetFromJsonAsync<JsonElement>("/members")).GetArrayLength());
        Assert.Equal(managerId, (await manager.GetFromJsonAsync<JsonElement>($"/members/{managerId}")).GetProperty("userId").GetGuid());
        Assert.Equal(1, (await manager.GetFromJsonAsync<JsonElement>($"/conversations/{managerId}")).GetArrayLength());
        Assert.Equal(1, (await manager.GetFromJsonAsync<JsonElement>("/conversations/summary")).GetProperty("unanswered").GetArrayLength());
        Assert.Equal(0, (await manager.GetFromJsonAsync<JsonElement>("/members/employees")).GetArrayLength());

        Assert.Empty(await ReadsAsync(manager));
    }

    [Fact]
    public async Task The_contacts_of_the_employees_are_recorded_for_the_team_and_the_directory_is_not()
    {
        var (managerEmail, residentEmail) = (Mail("dona"), Mail("morador"));
        var (condoId, managerId) = await api.RegisterCondoAsync("Edifício dos Funcionários", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        await AddAsync(manager, "Morador", residentEmail, "Resident");
        (await manager.PostAsJsonAsync("/members/employees", new
        {
            name = "Zé", email = Mail("ze"), jobFunction = "Caretaker", phone = "51 98111-0004", showContact = true,
        })).EnsureSuccessStatusCode();

        var directory = await (await api.LoginAsync(residentEmail)).GetFromJsonAsync<JsonElement>("/members/employees");
        var details = await manager.GetFromJsonAsync<JsonElement>("/members/employees");

        Assert.False(directory[0].TryGetProperty("email", out _));
        Assert.True(details[0].TryGetProperty("email", out _));
        Assert.Equal([new Read(managerId, "api", AccessRecords.EmployeeList, condoId, "email,name,phone,unit")], await ReadsAsync(manager));
    }

    [Fact]
    public async Task Reading_a_conversation_with_the_assistant_records_whose_it_was()
    {
        var (managerEmail, deputyEmail) = (Mail("dona"), Mail("sub"));
        var (condoId, _) = await api.RegisterCondoAsync("Edifício das Conversas", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        var deputyId = await AddAsync(manager, "Subsíndico", deputyEmail, "DeputyManager");
        var ana = await AddAsync(manager, "Ana", Mail("ana"), "Resident");
        var silent = await AddAsync(manager, "Beto", Mail("beto"), "Resident");
        await SayAsync(condoId, ana, "Posso levar visita na piscina?", ChatOutcome.NoAnswer);
        await SayAsync(condoId, ana, "E no salão?");
        var deputy = await api.LoginAsync(deputyEmail);

        Assert.Equal(1, (await deputy.GetFromJsonAsync<JsonElement>("/conversations")).GetProperty("items").GetArrayLength());
        Assert.Equal(2, (await deputy.GetFromJsonAsync<JsonElement>($"/conversations/{ana}")).GetArrayLength());
        Assert.Equal(0, (await deputy.GetFromJsonAsync<JsonElement>($"/conversations/{silent}")).GetArrayLength());
        Assert.Equal(1, (await deputy.GetFromJsonAsync<JsonElement>("/conversations/summary")).GetProperty("unanswered").GetArrayLength());

        // Newest first: the questions of the summary, the conversation of one person, then the list of who talked,
        // which carries the last message of each person. The conversation of who never wrote has nothing to read.
        Assert.Equal(
            [
                new Read(deputyId, "api", AccessRecords.ConversationSummary, condoId, "questions"),
                new Read(deputyId, "api", AccessRecords.Conversation, ana, "messages"),
                new Read(deputyId, "api", AccessRecords.ConversationList, condoId, "messages"),
            ],
            await ReadsAsync(manager));
    }

    [Fact]
    public async Task The_read_is_recorded_in_the_condo_of_who_read()
    {
        var (emailA, emailB) = (Mail("dona-a"), Mail("dona-b"));
        var (condoA, _) = await api.RegisterCondoAsync("Edifício A", emailA);
        await api.RegisterCondoAsync("Edifício B", emailB);
        var (managerA, managerB) = (await api.LoginAsync(emailA), await api.LoginAsync(emailB));
        await AddAsync(managerA, "Ana", Mail("ana"), "Resident");
        await AddAsync(managerB, "Bia", Mail("bia"), "Resident");

        (await managerA.GetAsync("/members")).EnsureSuccessStatusCode();

        Assert.Equal(condoA, Assert.Single(await ReadsAsync(managerA)).ResourceId);
        Assert.Empty(await ReadsAsync(managerB));
    }

    [Theory]
    [InlineData("Manager", HttpStatusCode.OK)]
    [InlineData("DeputyManager", HttpStatusCode.Forbidden)]
    [InlineData("Staff", HttpStatusCode.Forbidden)]
    [InlineData("Counselor", HttpStatusCode.Forbidden)]
    [InlineData("Resident", HttpStatusCode.Forbidden)]
    public async Task Only_the_manager_reads_the_record_of_reads(string role, HttpStatusCode expected)
    {
        var (managerEmail, email) = (Mail("dona"), Mail("pessoa"));
        await api.RegisterCondoAsync("Edifício do Registro", managerEmail);
        await AddAsync(await api.LoginAsync(managerEmail), "Pessoa", email, role);

        Assert.Equal(expected, (await (await api.LoginAsync(email)).GetAsync("/audit/access-log")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonymous().GetAsync("/audit/access-log")).StatusCode);
    }

    /// <summary>
    ///     Verifies who opens the record of a person and a conversation, role by role, and that each one who does is
    ///     the one recorded.
    /// </summary>
    [Theory]
    [InlineData("DeputyManager", HttpStatusCode.OK, HttpStatusCode.OK)]
    [InlineData("Staff", HttpStatusCode.OK, HttpStatusCode.Forbidden)]
    [InlineData("Counselor", HttpStatusCode.OK, HttpStatusCode.Forbidden)]
    [InlineData("Resident", HttpStatusCode.Forbidden, HttpStatusCode.Forbidden)]
    public async Task Each_role_opens_only_what_it_may_and_is_recorded_when_it_does(string role, HttpStatusCode record, HttpStatusCode conversation)
    {
        var (managerEmail, email) = (Mail("dona"), Mail("pessoa"));
        var (condoId, _) = await api.RegisterCondoAsync("Edifício dos Papéis", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        var reader = await AddAsync(manager, "Pessoa", email, role);
        var ana = await AddAsync(manager, "Ana", Mail("ana"), "Resident");
        await SayAsync(condoId, ana, "Tem vaga para visita?");
        var client = await api.LoginAsync(email);

        Assert.Equal(record, (await client.GetAsync($"/members/{ana}")).StatusCode);
        Assert.Equal(record, (await client.GetAsync("/members")).StatusCode);
        Assert.Equal(conversation, (await client.GetAsync($"/conversations/{ana}")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonymous().GetAsync($"/members/{ana}")).StatusCode);

        var expected = new List<string>();
        if (conversation == HttpStatusCode.OK) expected.Add(AccessRecords.Conversation);
        if (record == HttpStatusCode.OK) expected.AddRange([AccessRecords.MemberList, AccessRecords.Member]);
        var reads = await ReadsAsync(manager);
        Assert.Equal(expected, reads.Select(r => r.Resource));
        Assert.All(reads, r => Assert.Equal(reader, r.Actor));
    }

    [Fact]
    public async Task A_read_that_cannot_be_recorded_is_refused_instead_of_answered()
    {
        var managerEmail = Mail("dona");
        await api.RegisterCondoAsync("Edifício sem Registro", managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        var anaEmail = Mail("ana");
        await AddAsync(manager, "Ana", anaEmail, "Resident");

        await using var server = api.With(services => services.Replace(ServiceDescriptor.Scoped<IAccessLog, BrokenAccessLog>()));
        using var client = server.CreateClient();
        client.DefaultRequestHeaders.Add(ClientAddressFromHeader.Header, ClientAddressFromHeader.NewAddress());
        (await client.PostAsJsonAsync("/auth/request-code", new { email = managerEmail })).EnsureSuccessStatusCode();
        var session = await (await client.PostAsJsonAsync("/auth/verify-code", new { email = managerEmail, code = api.Emails.LastCodeFor(managerEmail) }))
            .Content.ReadFromJsonAsync<JsonElement>();
        client.DefaultRequestHeaders.Authorization = new("Bearer", session.GetProperty("token").GetString());
        var response = await client.GetAsync("/members");

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.DoesNotContain(anaEmail, await response.Content.ReadAsStringAsync());
    }

    private sealed class BrokenAccessLog : IAccessLog
    {
        public Task RecordAsync(string resource, Guid resourceId, IReadOnlyCollection<string> fields, CancellationToken ct) => Fail();
        public Task RecordPersonAsync(string resource, Guid personId, IReadOnlyCollection<string> fields, CancellationToken ct) => Fail();
        public Task RecordListAsync(string resource, IEnumerable<Guid> people, IReadOnlyCollection<string> fields, CancellationToken ct) => Fail();
        private static Task Fail() => Task.FromException(new InvalidOperationException("The access log is out of reach."));
    }
}
