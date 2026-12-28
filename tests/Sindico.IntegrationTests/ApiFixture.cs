using System.Collections.Concurrent;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.RegularExpressions;
using Sindico.Common.Email;
using Sindico.Identity.Contracts;
using Sindico.Common.Tenancy;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Time.Testing;
using Testcontainers.MsSql;

namespace Sindico.IntegrationTests;

/// <summary>
///     Runs the real API against a SQL Server container.
/// </summary>
/// <remarks>
///     Requires Docker to be running.
/// </remarks>
public sealed class ApiFixture : IAsyncLifetime
{
    private readonly MsSqlContainer _database = new MsSqlBuilder("mcr.microsoft.com/mssql/server:2022-latest").Build();
    private WebApplicationFactory<Program> _factory = null!;

    private readonly string _files = Path.Combine(Path.GetTempPath(), "sindico-it-" + Guid.NewGuid().ToString("N"));

    /// <summary>
    ///     The e-mail named as administrator in the configuration of the test server.
    /// </summary>
    public const string AdminEmail = "admin-da-casa@exemplo.test";

    /// <summary>
    ///     A second administrator e-mail of the configuration, kept for one test: that administrator has never signed in.
    /// </summary>
    public const string UnseenAdminEmail = "admin-que-nunca-entrou@exemplo.test";

    /// <summary>
    ///     A third administrator e-mail of the configuration, kept for one test: its row is stored in an old, unfolded form.
    /// </summary>
    public const string OldRowAdminEmail = "admin-de-linha-antiga@exemplo.test";

    /// <summary>
    ///     The e-mails the server sent.
    /// </summary>
    public FakeEmail Emails { get; } = new();

    /// <summary>
    ///     The errors the server logged, to explain a 500.
    /// </summary>
    public CapturingLoggerProvider Logs { get; } = new();

    /// <summary>
    ///     The WhatsApp replies the server tried to send.
    /// </summary>
    public CapturingChatSender Chat { get; } = new();

    /// <summary>
    ///     Stands in for the model that reads free text. It is off unless a test turns it on.
    /// </summary>
    public ScriptedInterpreter Interpreter { get; } = new();

    /// <summary>
    ///     The files Meta would hold for the messages of a test, by their identifier.
    /// </summary>
    public FakeChatMedia Media { get; } = new();

    public ScriptedKnowledge Knowledge { get; } = new();

    /// <summary>
    ///     Stands in for the model that reads rosters of units and people. It is off unless a test turns it on.
    /// </summary>
    public ScriptedRosterReader Roster { get; } = new();

    /// <summary>
    ///     The clock of the test server: a Wednesday at midday in Brasília (15:00 UTC), far from midnight and from the
    ///     turn of the month.
    /// </summary>
    /// <remarks>
    ///     It moves a millisecond on every reading, so that two records never share the same instant. A test that needs
    ///     "today" reads it here, never from the machine clock, so it passes at any hour.
    /// </remarks>
    public FakeTimeProvider Clock { get; } = new(new DateTimeOffset(2026, 12, 16, 15, 0, 0, TimeSpan.Zero))
    {
        AutoAdvanceAmount = TimeSpan.FromMilliseconds(1),
    };

    /// <summary>
    ///     Gets today in the condo time zone, by the clock of the test server.
    /// </summary>
    public DateOnly Today => Sindico.Common.Time.CondoCalendar.Today(Clock);

    public async Task InitializeAsync()
    {
        await _database.StartAsync();
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(host =>
        {
            host.UseEnvironment("Development");
            host.ConfigureLogging(logging => logging.AddProvider(Logs));
            // A database of its own, created by the migrations: unlike master, it reads committed snapshots, as Azure SQL does.
            host.UseSetting("ConnectionStrings:Database",
                new Microsoft.Data.SqlClient.SqlConnectionStringBuilder(_database.GetConnectionString()) { InitialCatalog = "sindico" }.ConnectionString);
            host.UseSetting("Onboarding:OpenRegistration", "true");
            host.UseSetting("Files:Root", _files);
            host.UseSetting("Admin:Emails:0", AdminEmail);
            host.UseSetting("Admin:Emails:1", UnseenAdminEmail);
            host.UseSetting("Admin:Emails:2", OldRowAdminEmail);
            // Without the final slash, as an operator may write it.
            host.UseSetting("Site:BaseUrl", "https://sindico.test/app");
            host.UseSetting("Google:ClientId", FakeGoogle.ClientId);
            host.UseSetting("Apple:ClientId", FakeApple.ClientId);
            host.UseSetting("Facebook:AppId", FakeFacebook.AppId);
            host.UseSetting("Meta:AppSecret", CapturingChatSender.AppSecret);
            host.UseSetting("Meta:VerifyToken", CapturingChatSender.VerifyToken);
            host.UseSetting("Meta:PhoneNumberId", CapturingChatSender.PhoneNumberId);
            host.ConfigureServices(services =>
            {
                services.RemoveAll<TimeProvider>();
                services.AddSingleton<TimeProvider>(Clock);
                services.RemoveAll<IEmailSender>();
                services.AddSingleton<IEmailSender>(Emails);
                services.RemoveAll<IGoogleTokenValidator>();
                services.AddSingleton<IGoogleTokenValidator>(new FakeGoogle());
                services.RemoveAll<IAppleTokenValidator>();
                services.AddSingleton<IAppleTokenValidator>(new FakeApple());
                services.RemoveAll<IFacebookTokenValidator>();
                services.AddSingleton<IFacebookTokenValidator>(new FakeFacebook());
                services.RemoveAll<Sindico.Conversation.Infrastructure.IChatSender>();
                services.AddSingleton<Sindico.Conversation.Infrastructure.IChatSender>(Chat);
                services.RemoveAll<Sindico.Conversation.Infrastructure.IMessageInterpreter>();
                services.AddSingleton<Sindico.Conversation.Infrastructure.IMessageInterpreter>(Interpreter);
                services.RemoveAll<Sindico.Conversation.Infrastructure.IQuestionAnswerer>();
                services.AddSingleton<Sindico.Conversation.Infrastructure.IQuestionAnswerer>(Knowledge);
                services.RemoveAll<Sindico.Common.Knowledge.IDocumentTranscriber>();
                services.AddSingleton<Sindico.Common.Knowledge.IDocumentTranscriber>(Knowledge);
                services.RemoveAll<Sindico.Common.Import.IRosterReader>();
                services.AddSingleton<Sindico.Common.Import.IRosterReader>(Roster);
                services.RemoveAll<Sindico.Conversation.Infrastructure.IChatMedia>();
                services.AddSingleton<Sindico.Conversation.Infrastructure.IChatMedia>(Media);
                services.AddSingleton<IStartupFilter, ClientAddressFromHeader>();
                Sindico.Persistence.Jobs.JobRegistration.AddJob<LaterJob, LaterJobHandler>(services);
            });
        });

        await using var scope = _factory.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
    }

    public async Task DisposeAsync()
    {
        await _factory.DisposeAsync();
        await _database.DisposeAsync();
        if (Directory.Exists(_files)) Directory.Delete(_files, recursive: true);
    }

    /// <summary>
    ///     Returns a client without a session, coming from an address no other client uses.
    /// </summary>
    /// <remarks>
    ///     The server limits the attempts of each address, and every test shares one server: a fresh address keeps
    ///     the sign-ins of one test from counting against another.
    /// </remarks>
    public HttpClient Anonymous() => Anonymous(ClientAddressFromHeader.NewAddress());

    /// <summary>
    ///     Returns a client without a session, coming from the given address.
    /// </summary>
    public HttpClient Anonymous(string address)
    {
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Add(ClientAddressFromHeader.Header, address);
        return client;
    }

    /// <summary>
    ///     Returns the same server with some services replaced, on the same database, clock and stand-ins.
    /// </summary>
    /// <remarks>
    ///     The caller disposes it. Used to run a real caller of the model against a stub of the API.
    /// </remarks>
    public WebApplicationFactory<Program> With(Action<IServiceCollection> replace) =>
        _factory.WithWebHostBuilder(host => host.ConfigureTestServices(replace));

    public IServiceProvider Services => _factory.Services;

    /// <summary>
    ///     The folder of the file store of the test server.
    /// </summary>
    public string FilesRoot => _files;

    /// <summary>
    ///     The runner of the background jobs of the test server, which a test may stop and start again as a deploy would.
    /// </summary>
    public Sindico.Persistence.Jobs.JobRunner Runner =>
        Services.GetServices<Microsoft.Extensions.Hosting.IHostedService>().OfType<Sindico.Persistence.Jobs.JobRunner>().Single();

    /// <summary>
    ///     Waits until every background job of a condo is done or given up.
    /// </summary>
    /// <remarks>
    ///     Each check wakes the runner as a save would. A runner that was reading the jobs when a test moved the fake
    ///     clock goes back to sleep counting from the new time, and the fake clock does not move again by itself.
    /// </remarks>
    public async Task JobsDoneAsync(Guid condoId)
    {
        for (var i = 0; i < 200; i++)
        {
            Services.GetRequiredService<Sindico.Persistence.Jobs.JobSignal>().Notify();
            await using var scope = Services.CreateAsyncScope();
            scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
            var pending = await scope.ServiceProvider.GetRequiredService<AppDbContext>().Set<Sindico.Persistence.Jobs.QueuedJob>()
                .AnyAsync(j => j.DoneAt == null && j.GaveUpAt == null);
            if (!pending) return;
            await Task.Delay(50);
        }

        throw new TimeoutException("The background jobs were not done.");
    }

    /// <summary>
    ///     The daily check of the file store of the test server.
    /// </summary>
    public Sindico.Persistence.Jobs.FileSweep Sweep =>
        Services.GetServices<Microsoft.Extensions.Hosting.IHostedService>().OfType<Sindico.Persistence.Jobs.FileSweep>().Single();

    public async Task<(Guid CondoId, Guid ManagerId)> RegisterCondoAsync(string condo, string managerEmail)
    {
        var response = await Anonymous().PostAsJsonAsync("/condos", new { condoName = condo, managerName = "Dono", managerEmail });
        response.EnsureSuccessStatusCode();
        var body = await response.Content.ReadFromJsonAsync<Registered>();
        return (body!.CondoId, body.ManagerUserId);
    }

    /// <summary>
    ///     Registers the condos that share a building, so that its units can be created in them.
    /// </summary>
    /// <param name="manager">A session of the team of the building.</param>
    /// <param name="names">The names of the condos, two or more.</param>
    /// <returns>A task that represents the asynchronous operation.</returns>
    public static async Task SetPartsAsync(HttpClient manager, params string[] names) =>
        (await manager.PutAsJsonAsync("/units/layout", new { blockWord = "Block", parts = names.Select(name => new { name }) })).EnsureSuccessStatusCode();

    public async Task<HttpClient> LoginAsync(string email, Guid? condoId = null)
    {
        var client = Anonymous();
        (await client.PostAsJsonAsync("/auth/request-code", new { email })).EnsureSuccessStatusCode();
        var response = await client.PostAsJsonAsync("/auth/verify-code", new { email, code = Emails.LastCodeFor(email), condoId });
        response.EnsureSuccessStatusCode();
        var session = await response.Content.ReadFromJsonAsync<Session>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", session!.Token);
        return client;
    }

    /// <summary>
    ///     Adds a new person to the team of a condo.
    /// </summary>
    /// <param name="condoId">The condo.</param>
    /// <param name="email">The e-mail of the new person.</param>
    /// <param name="role">The role in the condo.</param>
    /// <returns>A task that represents the asynchronous operation.</returns>
    public async Task AddMemberAsync(Guid condoId, string email, Role role)
    {
        await using var scope = Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var user = await db.Set<User>().FirstOrDefaultAsync(u => u.Email == email);
        if (user is null)
        {
            user = new User(email, role.ToString(), Clock.GetUtcNow());
            db.Add(user);
        }
        db.Add(new Membership(condoId, user.Id, role, Clock.GetUtcNow()));
        await db.SaveChangesAsync();
    }

    /// <summary>
    ///     Gives a person a password, as if they had set it, creating the person when they do not exist.
    /// </summary>
    /// <param name="email">The e-mail of the person.</param>
    /// <param name="password">The password as typed.</param>
    /// <returns>A task that represents the asynchronous operation.</returns>
    public async Task SetPasswordAsync(string email, string password)
    {
        await using var scope = Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var address = EmailAddress.Normalize(email);
        var user = await db.Set<User>().FirstOrDefaultAsync(u => u.Email == address);
        if (user is null)
        {
            user = new User(address, address[..address.IndexOf('@')], Clock.GetUtcNow());
            db.Add(user);
        }
        var hash = new Microsoft.AspNetCore.Identity.PasswordHasher<object>().HashPassword(null!, password);
        db.Add(new PasswordCredential(user.Id, hash, Clock.GetUtcNow()));
        await db.SaveChangesAsync();
    }

    private sealed record Registered(Guid CondoId, Guid ManagerUserId);
    private sealed record Session(string Token);
}

/// <summary>
///     Represents an e-mail the server sent: who to, the subject and the text.
/// </summary>
public sealed record SentEmail(string To, string Subject, string Body);

/// <summary>
///     Stands in for the e-mail provider: keeps every message instead of sending it.
/// </summary>
/// <remarks>
///     It can send unless a test turns <see cref="IsConfigured" /> off.
/// </remarks>
public sealed partial class FakeEmail : IEmailSender
{
    private readonly ConcurrentQueue<SentEmail> _sent = new();

    public bool IsConfigured { get; set; } = true;

    /// <summary>
    ///     The exception every sending throws while set, as when the provider refuses or does not answer.
    /// </summary>
    public Exception? Failure { get; set; }

    /// <summary>
    ///     How long every sending takes while set, as when the provider is slow: requests sent at once then overlap.
    /// </summary>
    public TimeSpan Delay { get; set; }

    public async Task SendAsync(string to, string subject, string body, CancellationToken ct)
    {
        if (Delay > TimeSpan.Zero) await Task.Delay(Delay, ct);
        if (Failure is { } failure) throw failure;
        _sent.Enqueue(new SentEmail(to, subject, body));
    }

    /// <summary>
    ///     Returns the e-mails sent to an address so far, oldest first.
    /// </summary>
    public IReadOnlyList<SentEmail> SentTo(string email) => [.. _sent.Where(m => m.To == email)];

    /// <summary>
    ///     Every e-mail the server sent, in order.
    /// </summary>
    public IReadOnlyList<SentEmail> Sent => [.. _sent];

    /// <summary>
    ///     Returns how many e-mails were sent to an address.
    /// </summary>
    public int CountFor(string email) => _sent.Count(m => m.To == email);

    public bool Received(string email) => _sent.Any(m => m.To == email);
    /// <summary>
    ///     Returns the text of the last e-mail sent to an address.
    /// </summary>
    /// <exception cref="KeyNotFoundException">The address got no e-mail.</exception>
    public string LastBodyFor(string email) =>
        SentTo(email) is [.., var last] ? last.Body : throw new KeyNotFoundException($"No e-mail was sent to {email}.");

    public string LastCodeFor(string email) => SixDigits().Match(LastBodyFor(email)).Value;

    [GeneratedRegex(@"\d{6}")]
    private static partial Regex SixDigits();
}

/// <summary>
///     Stands in for Meta on the way out: keeps the replies instead of sending them.
/// </summary>
public sealed class CapturingChatSender : Sindico.Conversation.Infrastructure.IChatSender
{
    public const string AppSecret = "segredo-do-app-de-teste";
    public const string VerifyToken = "token-de-verificacao-de-teste";
    public const string PhoneNumberId = "100000000000001";

    private readonly ConcurrentDictionary<string, ConcurrentQueue<string>> _sent = new();
    private readonly ConcurrentDictionary<string, (TaskCompletionSource Reached, TaskCompletionSource Release)> _holding = new();

    public bool IsConfigured => true;

    public bool HasNoticeTemplate => true;

    /// <summary>
    ///     The notice templates the server tried to send: the phone, the name of the condo and the title.
    /// </summary>
    public ConcurrentQueue<(string To, string Condo, string Title)> Templates { get; } = new();

    /// <summary>
    ///     The phones whose messages the channel refuses, as it does with an expired token.
    /// </summary>
    public ConcurrentDictionary<string, bool> Refusing { get; } = new();

    /// <summary>
    ///     Makes the next message to a phone wait before it is sent, so a test can act while the answer is on its way.
    ///     The message is sent after <c>Release</c> is completed, unless the sending was cancelled meanwhile.
    /// </summary>
    public (TaskCompletionSource Reached, TaskCompletionSource Release) Hold(string to)
    {
        var hold = (Reached: new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously),
            Release: new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously));
        _holding[to] = hold;
        return hold;
    }

    public async Task<bool> SendAsync(string to, string text, CancellationToken ct)
    {
        if (_holding.TryRemove(to, out var hold))
        {
            hold.Reached.TrySetResult();
            await hold.Release.Task;
            ct.ThrowIfCancellationRequested();
        }

        if (Refusing.ContainsKey(to)) return false;
        _sent.GetOrAdd(to, _ => new()).Enqueue(text);
        return true;
    }

    public Task<bool> SendFileAsync(string to, Sindico.Common.Conversation.ChatFile file, string? caption, CancellationToken ct) =>
        SendAsync(to, $"[{file.Name} {file.ContentType}] {caption}".TrimEnd(), ct);

    /// <summary>
    ///     Makes the channel refuse every notice template while set, as it does with a template that was not approved.
    /// </summary>
    public bool RefuseTemplates { get; set; }

    public Task<bool> SendNoticeTemplateAsync(string to, string condoName, string title, CancellationToken ct)
    {
        if (RefuseTemplates) return Task.FromResult(false);
        Templates.Enqueue((to, condoName, title));
        return Task.FromResult(true);
    }

    /// <summary>
    ///     Returns the replies sent to a phone so far, oldest first.
    /// </summary>
    public IReadOnlyList<string> SentTo(string phone) => _sent.TryGetValue(phone, out var texts) ? [.. texts] : [];
}

[CollectionDefinition(Name)]
public sealed class ApiCollection : ICollectionFixture<ApiFixture>
{
    public const string Name = "api";
}

/// <summary>
///     Stands in for Google: a token is the word <c>google</c> or <c>unverified</c>, a colon and the e-mail.
/// </summary>
public sealed class FakeGoogle : IGoogleTokenValidator
{
    public const string ClientId = "test-client.apps.googleusercontent.test";

    public static string Token(string email) => "google:" + email;
    public static string Unverified(string email) => "unverified:" + email;

    public bool IsConfigured => true;

    public Task<GoogleIdentity?> ValidateAsync(string idToken, CancellationToken ct) =>
        Task.FromResult(idToken.Split(':', 2) switch
        {
            ["google", var email] => new GoogleIdentity(email, true),
            ["unverified", var email] => new GoogleIdentity(email, false),
            _ => null,
        });
}

/// <summary>
///     Stands in for Apple: a token is the word <c>apple</c> or <c>unverified</c>, a colon and the e-mail.
/// </summary>
public sealed class FakeApple : IAppleTokenValidator
{
    public const string ClientId = "test.services.apple.test";

    public static string Token(string email) => "apple:" + email;
    public static string Unverified(string email) => "unverified:" + email;

    public bool IsConfigured => true;

    public Task<AppleIdentity?> ValidateAsync(string idToken, CancellationToken ct) =>
        Task.FromResult(idToken.Split(':', 2) switch
        {
            ["apple", var email] => new AppleIdentity(email, true),
            ["unverified", var email] => new AppleIdentity(email, false),
            _ => null,
        });
}

/// <summary>
///     Stands in for Facebook: a token is the word <c>facebook</c>, a colon and the e-mail; the other tokens are
///     <see cref="OtherApp" /> (issued to another app) and <see cref="NoEmail" /> (an account without e-mail).
/// </summary>
public sealed class FakeFacebook : IFacebookTokenValidator
{
    public const string AppId = "1234567890";
    public const string OtherApp = "other-app";
    public const string NoEmail = "no-email";

    public static string Token(string email) => "facebook:" + email;

    public bool IsConfigured => true;

    public Task<FacebookIdentity?> ValidateAsync(string accessToken, CancellationToken ct) =>
        Task.FromResult(accessToken.Split(':', 2) switch
        {
            ["facebook", var email] => new FacebookIdentity(email),
            [NoEmail] => new FacebookIdentity(null),
            _ => null,
        });
}

/// <summary>
///     Publishes notices the way the site does, as a form.
/// </summary>
public static class Notices
{
    public static async Task<HttpResponseMessage> PublishAsync(HttpClient client, string title, string body, params (string Name, byte[] Bytes)[] files)
    {
        using var form = new MultipartFormDataContent { { new StringContent(title), "title" }, { new StringContent(body), "body" } };
        foreach (var (name, bytes) in files)
        {
            var part = new ByteArrayContent(bytes);
            part.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("application/octet-stream");
            form.Add(part, "files", name);
        }

        return await client.PostAsync("/building/notices", form);
    }

    /// <summary>
    ///     Returns a moment as the site sends it: the day and the time in the time of the condo.
    /// </summary>
    public static (string Day, string Time) At(DateTimeOffset moment)
    {
        var local = TimeZoneInfo.ConvertTime(moment, Sindico.Common.Time.CondoCalendar.Zone);
        return (local.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture), local.ToString("HH:mm", System.Globalization.CultureInfo.InvariantCulture));
    }

    /// <summary>
    ///     Builds the form of a notice with a time, with the files it keeps and the new ones.
    /// </summary>
    public static MultipartFormDataContent Form(
        string title, string body, (string Day, string Time)? at, IEnumerable<Guid>? keep = null, params (string Name, byte[] Bytes)[] files)
    {
        var form = new MultipartFormDataContent { { new StringContent(title), "title" }, { new StringContent(body), "body" } };
        if (at is var (day, time))
        {
            form.Add(new StringContent(day), "day");
            form.Add(new StringContent(time), "time");
        }

        foreach (var id in keep ?? []) form.Add(new StringContent(id.ToString()), "keep");
        foreach (var (name, bytes) in files)
        {
            var part = new ByteArrayContent(bytes);
            part.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("application/octet-stream");
            form.Add(part, "files", name);
        }

        return form;
    }

    public static async Task<HttpResponseMessage> ScheduleAsync(
        HttpClient client, string title, string body, DateTimeOffset at, params (string Name, byte[] Bytes)[] files)
    {
        using var form = Form(title, body, At(at), null, files);
        return await client.PostAsync("/building/notices", form);
    }

    public static async Task<HttpResponseMessage> EditAsync(
        HttpClient client, Guid id, string title, string body, DateTimeOffset? at, IEnumerable<Guid>? keep = null,
        params (string Name, byte[] Bytes)[] files)
    {
        using var form = Form(title, body, at is { } moment ? At(moment) : null, keep, files);
        return await client.PutAsync($"/building/notices/{id}", form);
    }

    /// <summary>
    ///     Waits for the sending of a notice outside the site to finish and returns how it went, as the manager sees it.
    /// </summary>
    public static async Task<System.Text.Json.JsonElement> DeliveryAsync(HttpClient manager, Guid noticeId)
    {
        for (var attempt = 0; attempt < 100; attempt++)
        {
            var notices = await System.Net.Http.Json.HttpClientJsonExtensions.GetFromJsonAsync<System.Text.Json.JsonElement>(manager, "/building/notices");
            var notice = notices.EnumerateArray().First(n => n.GetProperty("id").GetGuid() == noticeId);
            if (notice.GetProperty("delivery").ValueKind == System.Text.Json.JsonValueKind.Object) return notice.GetProperty("delivery");
            await Task.Delay(100);
        }

        throw new TimeoutException("The notice was not sent in time.");
    }
}

/// <summary>
///     Stands in for the model: answers what the test scripted and keeps what it was shown.
/// </summary>
public sealed class ScriptedInterpreter : Sindico.Conversation.Infrastructure.IMessageInterpreter
{
    public bool IsConfigured { get; set; }

    public Func<Sindico.Conversation.Infrastructure.InterpreterInput, Sindico.Conversation.Infrastructure.Interpretation?> Read { get; set; } = _ => null;

    public ConcurrentQueue<Sindico.Conversation.Infrastructure.InterpreterInput> Seen { get; } = new();

    public Task<Sindico.Conversation.Infrastructure.Interpretation?> InterpretAsync(
        Sindico.Conversation.Infrastructure.InterpreterInput input, CancellationToken ct)
    {
        Seen.Enqueue(input);
        return Task.FromResult(Read(input));
    }
}

/// <summary>
///     Stands in for the model that transcribes documents and answers from them: the transcription is a fixed text
///     and the answer is whatever the test scripted from the documents it was given.
/// </summary>
public sealed class ScriptedKnowledge : Sindico.Conversation.Infrastructure.IQuestionAnswerer, Sindico.Common.Knowledge.IDocumentTranscriber
{
    public bool IsConfigured => true;

    public string? Transcription { get; set; } = "Art. 1. A piscina abre das 8h as 22h.";

    public Func<string, IReadOnlyList<Sindico.Common.Knowledge.KnowledgeText>, string?> Answer { get; set; } = (_, _) => null;

    public Task<string?> TranscribeAsync(byte[] content, string contentType, CancellationToken ct) => Task.FromResult(Transcription);

    public Task<string?> AnswerAsync(string question, IReadOnlyList<Sindico.Common.Knowledge.KnowledgeText> documents, CancellationToken ct) =>
        Task.FromResult(Answer(question, documents));
}

/// <summary>
///     Stands in for Meta on the way in: gives the bytes of the files a test registered.
/// </summary>
public sealed class FakeChatMedia : Sindico.Conversation.Infrastructure.IChatMedia
{
    private readonly ConcurrentDictionary<string, byte[]> _files = new();

    public string Add(byte[] content)
    {
        var id = Guid.NewGuid().ToString("N");
        _files[id] = content;
        return id;
    }

    public Task<byte[]?> DownloadAsync(string mediaId, CancellationToken ct) => Task.FromResult(_files.GetValueOrDefault(mediaId));
}

/// <summary>
///     Stands in for the model that reads rosters: answers what the test scripted from the text it was given.
/// </summary>
public sealed class ScriptedRosterReader : Sindico.Common.Import.IRosterReader
{
    public bool IsConfigured { get; set; }

    public Func<string, IReadOnlyList<Sindico.Common.Import.RosterLine>?> Read { get; set; } = _ => [];

    public Task<IReadOnlyList<Sindico.Common.Import.RosterLine>?> ReadTextAsync(string text, CancellationToken ct) => Task.FromResult(Read(text));

    public Task<IReadOnlyList<Sindico.Common.Import.RosterLine>?> ReadPdfAsync(byte[] pdf, CancellationToken ct) => Task.FromResult(Read(""));
}
