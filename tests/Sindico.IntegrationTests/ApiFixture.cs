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
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Testcontainers.PostgreSql;

namespace Sindico.IntegrationTests;

/// <summary>
///     Runs the real API against a PostgreSQL container.
/// </summary>
/// <remarks>
///     Requires Docker to be running.
/// </remarks>
public sealed class ApiFixture : IAsyncLifetime
{
    private readonly PostgreSqlContainer _postgres = new PostgreSqlBuilder("postgres:17-alpine").Build();
    private WebApplicationFactory<Program> _factory = null!;

    private readonly string _files = Path.Combine(Path.GetTempPath(), "sindico-it-" + Guid.NewGuid().ToString("N"));

    /// <summary>
    ///     The e-mail named as administrator in the configuration of the test server.
    /// </summary>
    public const string AdminEmail = "admin-da-casa@exemplo.test";

    public CapturingEmailSender Emails { get; } = new();

    /// <summary>
    ///     The WhatsApp replies the server tried to send.
    /// </summary>
    public CapturingChatSender Chat { get; } = new();

    public async Task InitializeAsync()
    {
        await _postgres.StartAsync();
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(host =>
        {
            host.UseEnvironment("Development");
            host.UseSetting("ConnectionStrings:Postgres", _postgres.GetConnectionString());
            host.UseSetting("Onboarding:OpenRegistration", "true");
            host.UseSetting("Files:Root", _files);
            host.UseSetting("Admin:Emails:0", AdminEmail);
            host.UseSetting("Google:ClientId", FakeGoogle.ClientId);
            host.UseSetting("Meta:AppSecret", CapturingChatSender.AppSecret);
            host.UseSetting("Meta:VerifyToken", CapturingChatSender.VerifyToken);
            host.UseSetting("Meta:PhoneNumberId", CapturingChatSender.PhoneNumberId);
            host.ConfigureServices(services =>
            {
                services.RemoveAll<IEmailSender>();
                services.AddSingleton<IEmailSender>(Emails);
                services.RemoveAll<IGoogleTokenValidator>();
                services.AddSingleton<IGoogleTokenValidator>(new FakeGoogle());
                services.RemoveAll<Sindico.Conversation.Infrastructure.IChatSender>();
                services.AddSingleton<Sindico.Conversation.Infrastructure.IChatSender>(Chat);
            });
        });

        await using var scope = _factory.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
    }

    public async Task DisposeAsync()
    {
        await _factory.DisposeAsync();
        await _postgres.DisposeAsync();
        if (Directory.Exists(_files)) Directory.Delete(_files, recursive: true);
    }

    public HttpClient Anonymous() => _factory.CreateClient();
    public IServiceProvider Services => _factory.Services;

    public async Task<(Guid CondoId, Guid ManagerId)> RegisterCondoAsync(string condo, string managerEmail)
    {
        var response = await Anonymous().PostAsJsonAsync("/condos", new { condoName = condo, managerName = "Dono", managerEmail });
        response.EnsureSuccessStatusCode();
        var body = await response.Content.ReadFromJsonAsync<Registered>();
        return (body!.CondoId, body.ManagerUserId);
    }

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
            user = new User(email, role.ToString(), DateTimeOffset.UtcNow);
            db.Add(user);
        }
        db.Add(new Membership(condoId, user.Id, role, DateTimeOffset.UtcNow));
        await db.SaveChangesAsync();
    }

    private sealed record Registered(Guid CondoId, Guid ManagerUserId);
    private sealed record Session(string Token);
}

public sealed partial class CapturingEmailSender : IEmailSender
{
    private readonly ConcurrentDictionary<string, string> _lastBody = new();

    public Task SendAsync(string to, string subject, string body, CancellationToken ct)
    {
        _lastBody[to] = body;
        return Task.CompletedTask;
    }

    public bool Received(string email) => _lastBody.ContainsKey(email);
    public string LastCodeFor(string email) => SixDigits().Match(_lastBody[email]).Value;
    public string LastBodyFor(string email) => _lastBody[email];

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

    public bool IsConfigured => true;

    public Task<bool> SendAsync(string to, string text, CancellationToken ct)
    {
        _sent.GetOrAdd(to, _ => new()).Enqueue(text);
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
