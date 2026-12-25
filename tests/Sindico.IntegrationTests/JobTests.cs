using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Sindico.Common.Files;
using Sindico.Common.Tenancy;
using Sindico.Conversation.Domain;
using Sindico.Conversation.Infrastructure;
using Sindico.Persistence;
using Sindico.Persistence.Jobs;
using Sindico.Tickets.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.IntegrationTests;

/// <summary>
///     Checks that the work done in the background survives a stop of the server and is never done twice.
/// </summary>
/// <remarks>
///     A test stops the runner of the test server as a deploy would, acts, and starts it again. The runner is always
///     started again at the end, so the other tests find it running.
/// </remarks>
[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class JobTests(ApiFixture api)
{
    private static int _next = Random.Shared.Next(200_000_000, 290_000_000);
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 9, 8, 7, 6];
    private static readonly byte[] Scan = [0xFF, 0xD8, 0xFF, 0xE0, 0, 16, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 1, 0, 72, 0, 72, 0, 0];

    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";

    private async Task<(Guid CondoId, HttpClient Manager, string ResidentEmail, string Phone)> CondoWithResident(string condo)
    {
        var managerEmail = Mail("sindico");
        var (condoId, _) = await api.RegisterCondoAsync(condo, managerEmail);
        var manager = await api.LoginAsync(managerEmail);
        var rest = Interlocked.Increment(ref _next).ToString("D9")[1..];
        var residentEmail = Mail("morador");
        (await manager.PostAsJsonAsync("/members", new { name = "Rita Moradora", email = residentEmail, role = "Resident", phone = $"(51) 9{rest[..4]}-{rest[4..]}" }))
            .EnsureSuccessStatusCode();
        return (condoId, manager, residentEmail, $"5551{rest}");
    }

    /// <summary>
    ///     Writes one text as Meta would, which opens the day in which the person may be written to.
    /// </summary>
    private async Task SayAsync(string from, string text)
    {
        var body = JsonSerializer.Serialize(new
        {
            @object = "whatsapp_business_account",
            entry = new[] { new { changes = new[] { new { field = "messages", value = new
            {
                metadata = new { phone_number_id = CapturingChatSender.PhoneNumberId },
                messages = new[] { new { from, id = $"wamid.{Guid.NewGuid():N}", type = "text", text = new { body = text } } },
            } } } } },
        });
        var request = new HttpRequestMessage(HttpMethod.Post, "/webhooks/meta") { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        request.Headers.Add(MetaSignature.Header, MetaSignature.Of(CapturingChatSender.AppSecret, Encoding.UTF8.GetBytes(body)));
        Assert.Equal(HttpStatusCode.OK, (await api.Anonymous().SendAsync(request)).StatusCode);
    }

    /// <summary>
    ///     Runs an action with the runner stopped, then starts it again.
    /// </summary>
    private async Task WhileStoppedAsync(Func<Task> act)
    {
        await api.Runner.StopAsync(CancellationToken.None);
        try
        {
            await act();
        }
        finally
        {
            await api.Runner.StartAsync(CancellationToken.None);
        }
    }

    private async Task<List<QueuedJob>> JobsAsync(Guid condoId)
    {
        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().Set<QueuedJob>().AsNoTracking().ToListAsync();
    }

    private async Task<QueuedJob> DoneAsync(Guid condoId)
    {
        for (var i = 0; i < 100; i++)
        {
            var job = Assert.Single(await JobsAsync(condoId));
            if (job.DoneAt is not null) return job;
            await Task.Delay(50);
        }

        throw new TimeoutException("The job was not done.");
    }

    private async Task AddAsync(Guid condoId, params object[] rows)
    {
        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        db.AddRange(rows);
        await db.SaveChangesAsync();
    }

    [Fact]
    public async Task A_notice_published_while_the_runner_is_stopped_is_sent_once_when_it_starts_again()
    {
        var (condoId, manager, _, phone) = await CondoWithResident("Edifício Deploy");
        await SayAsync(phone, "Oi");
        var before = api.Chat.SentTo(phone).Count;
        Guid id = default;
        List<QueuedJob> waiting = [];
        IReadOnlyList<string> whileStopped = [];

        await WhileStoppedAsync(async () =>
        {
            var published = await Notices.PublishAsync(manager, "Água cortada", "Na quinta, das 9h às 12h.");
            id = (await published.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
            await Task.Delay(300);
            waiting = await JobsAsync(condoId);
            whileStopped = api.Chat.SentTo(phone);
        });
        var delivery = await Notices.DeliveryAsync(manager, id);
        await DoneAsync(condoId);
        // Starting once more, as a second deploy would, sends nothing again.
        await WhileStoppedAsync(() => Task.CompletedTask);
        await Task.Delay(300);

        Assert.Equal((null, 0), (Assert.Single(waiting).DoneAt, waiting[0].Attempts));
        Assert.Equal(before, whileStopped.Count);
        Assert.Equal(["📢 *Aviso do Edifício Deploy*\n\n*Assunto:* Água cortada\n\n*Mensagem:*\nNa quinta, das 9h às 12h.\n\n_Para falar com o prédio, responda esta mensagem._"], api.Chat.SentTo(phone).Skip(before));
        Assert.Equal(1, delivery.GetProperty("sent").GetInt32());
        Assert.Equal(1, Assert.Single(await JobsAsync(condoId)).Attempts);
    }

    [Fact]
    public async Task A_notice_taken_again_after_a_stop_skips_the_phones_it_already_reached()
    {
        var (condoId, manager, _, phone) = await CondoWithResident("Edifício Parada");
        await SayAsync(phone, "Oi");
        var before = api.Chat.SentTo(phone).Count;
        Guid id = default;

        await WhileStoppedAsync(async () =>
        {
            var published = await Notices.PublishAsync(manager, "Elevador parado", "Manutenção até as 17h.");
            id = (await published.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
            // A runner reached the phone and the server stopped before the job was marked as done.
            await using var scope = api.Services.CreateAsyncScope();
            scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var job = await db.Set<QueuedJob>().SingleAsync();
            job.Claim(api.Clock.GetUtcNow() - TimeSpan.FromHours(1), TimeSpan.FromMinutes(15));
            var reached = new NoticeDelivery(id, Key(phone), api.Clock.GetUtcNow());
            reached.Finish(NoticeOutcome.Sent);
            db.Add(reached);
            await db.SaveChangesAsync();
        });
        var delivery = await Notices.DeliveryAsync(manager, id);
        var job = await DoneAsync(condoId);

        Assert.Empty(api.Chat.SentTo(phone).Skip(before));
        Assert.Equal((1, 0, 0), (delivery.GetProperty("sent").GetInt32(), delivery.GetProperty("waiting").GetInt32(), delivery.GetProperty("failed").GetInt32()));
        Assert.Equal(2, job.Attempts);
    }

    [Fact]
    public async Task A_second_job_of_the_same_notice_e_mails_nobody_twice()
    {
        var (condoId, manager, residentEmail, _) = await CondoWithResident("Edifício Repetição");
        int Mails() => api.Emails.SentTo(residentEmail).Count(m => m.Subject.EndsWith(": Caixa d'água", StringComparison.Ordinal));
        var published = await Notices.PublishAsync(manager, "Caixa d'água", "Limpeza na terça.");
        var id = (await published.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        await Notices.DeliveryAsync(manager, id);
        var once = Mails();

        // The counts were lost and the notice was queued again: the sending runs a second time from the start.
        await using (var scope = api.Services.CreateAsyncScope())
        {
            scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.RemoveRange(await db.Set<Announcement>().Where(a => a.NoticeId == id).ToListAsync());
            scope.ServiceProvider.GetRequiredService<Sindico.Common.Jobs.IJobQueue>().Enqueue(new Sindico.Common.Conversation.NoticeAnnouncement(id));
            await db.SaveChangesAsync();
        }

        await api.JobsDoneAsync(condoId);
        var delivery = await Notices.DeliveryAsync(manager, id);

        Assert.Equal((1, 1), (once, Mails()));
        // Who had already been sent the e-mail still counts as sent to.
        Assert.Equal((2, 0), (delivery.GetProperty("emailed").GetInt32(), delivery.GetProperty("emailFailed").GetInt32()));
    }

    [Fact]
    public async Task A_notice_taken_again_after_its_counts_were_written_is_not_sent_again()
    {
        var (condoId, manager, _, phone) = await CondoWithResident("Edifício Contado");
        await SayAsync(phone, "Oi");
        var before = api.Chat.SentTo(phone).Count;
        Guid id = default;

        await WhileStoppedAsync(async () =>
        {
            var published = await Notices.PublishAsync(manager, "Gás desligado", "Amanhã de manhã.");
            id = (await published.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
            // A runner finished the sending and the server stopped before the job was marked as done.
            await using var scope = api.Services.CreateAsyncScope();
            scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var job = await db.Set<QueuedJob>().SingleAsync();
            job.Claim(api.Clock.GetUtcNow() - TimeSpan.FromHours(1), TimeSpan.FromMinutes(15));
            db.Add(new Announcement(id, 1, 0, 0, 0, api.Clock.GetUtcNow()));
            await db.SaveChangesAsync();
        });
        var job = await DoneAsync(condoId);
        var delivery = await Notices.DeliveryAsync(manager, id);

        Assert.Empty(api.Chat.SentTo(phone).Skip(before));
        Assert.Equal((1, 0, 0), (delivery.GetProperty("sent").GetInt32(), delivery.GetProperty("waiting").GetInt32(), delivery.GetProperty("failed").GetInt32()));
        Assert.Equal(2, job.Attempts);
    }

    [Fact]
    public async Task An_answer_given_while_the_runner_is_stopped_is_told_once_when_it_starts_again()
    {
        var (condoId, manager, residentEmail, phone) = await CondoWithResident("Edifício Retorno Tardio");
        var resident = await api.LoginAsync(residentEmail);
        var opened = await resident.PostAsJsonAsync("/tickets", new { subject = "Lâmpada queimada", category = "Maintenance", body = "No hall do 3º andar." });
        var ticket = await TicketAsync(manager, (await opened.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid());
        var (ticketId, number) = (ticket.GetProperty("id").GetGuid(), ticket.GetProperty("number").GetInt64());
        await SayAsync(phone, "Oi");
        var before = api.Chat.SentTo(phone).Count;
        IReadOnlyList<string> whileStopped = [];

        await WhileStoppedAsync(async () =>
        {
            (await manager.PostAsJsonAsync($"/tickets/{ticketId}/messages", new { body = "Trocamos hoje à tarde." })).EnsureSuccessStatusCode();
            await Task.Delay(300);
            whileStopped = api.Chat.SentTo(phone);
        });
        var job = await DoneAsync(condoId);
        await WhileStoppedAsync(() => Task.CompletedTask);
        await Task.Delay(300);

        Assert.Equal(before, whileStopped.Count);
        Assert.Equal([$"A equipe respondeu o seu chamado *{number}* (\"Lâmpada queimada\"):\n\nTrocamos hoje à tarde."], api.Chat.SentTo(phone).Skip(before));
        Assert.Equal(1, job.Attempts);
    }

    [Fact]
    public async Task An_answer_taken_again_after_a_stop_is_not_told_twice()
    {
        var (condoId, manager, residentEmail, phone) = await CondoWithResident("Edifício Sem Repetir");
        var resident = await api.LoginAsync(residentEmail);
        var ticket = await TicketAsync(manager, (await (await resident.PostAsJsonAsync("/tickets", new { subject = "Portão", category = "Maintenance", body = "Não fecha." }))
            .Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid());
        await SayAsync(phone, "Oi");
        var before = api.Chat.SentTo(phone).Count;

        await WhileStoppedAsync(async () =>
        {
            (await manager.PostAsJsonAsync($"/tickets/{ticket.GetProperty("id").GetGuid()}/messages", new { body = "Técnico chamado." })).EnsureSuccessStatusCode();
            // A runner told the person and the server stopped before the job was marked as done.
            await using var scope = api.Services.CreateAsyncScope();
            scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var job = await db.Set<QueuedJob>().SingleAsync();
            job.Claim(api.Clock.GetUtcNow() - TimeSpan.FromHours(1), TimeSpan.FromMinutes(15));
            db.Add(new JobDelivery(job.Id, ticket.GetProperty("openedByUserId").GetGuid().ToString("N"), api.Clock.GetUtcNow()));
            await db.SaveChangesAsync();
        });
        var done = await DoneAsync(condoId);

        Assert.Empty(api.Chat.SentTo(phone).Skip(before));
        Assert.Equal(2, done.Attempts);
    }

    [Fact]
    public async Task A_document_sent_while_the_runner_is_stopped_is_read_when_it_starts_again()
    {
        var (condoId, manager, _, _) = await CondoWithResident("Edifício Leitura Tardia");
        Guid id = default;
        string? whileStopped = null;

        await WhileStoppedAsync(async () =>
        {
            var form = new MultipartFormDataContent
            {
                { new StringContent("Regimento interno"), "title" }, { new StringContent("Rules"), "category" },
                { new StringContent("true"), "useInAnswers" }, { new ByteArrayContent(Scan), "file", "regimento.jpg" },
            };
            var sent = await manager.PostAsync("/building/documents", form);
            id = (await sent.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
            await Task.Delay(300);
            whileStopped = await ReadingAsync(manager, id);
        });
        var job = await DoneAsync(condoId);

        Assert.Equal("Waiting", whileStopped);
        Assert.Equal("Ready", await ReadingAsync(manager, id));
        Assert.Equal(1, job.Attempts);
    }

    private static async Task<JsonElement> TicketAsync(HttpClient manager, Guid id) =>
        (await manager.GetFromJsonAsync<JsonElement>($"/tickets/{id}")).GetProperty("ticket");

    private static async Task<string?> ReadingAsync(HttpClient manager, Guid id) =>
        (await manager.GetFromJsonAsync<JsonElement>("/building/documents")).EnumerateArray()
            .Single(d => d.GetProperty("id").GetGuid() == id).GetProperty("reading").GetString();

    [Fact]
    public async Task An_abandoned_draft_file_leaves_the_store_and_the_database_while_recent_drafts_and_request_files_stay()
    {
        var (condoId, _, residentEmail, phone) = await CondoWithResident("Edifício Faxina");
        var resident = await api.LoginAsync(residentEmail);
        var ticketId = (await (await resident.PostAsJsonAsync("/tickets", new { subject = "Infiltração", category = "Maintenance", body = "Na parede." }))
            .Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        var store = api.Services.GetRequiredService<IFileStore>();
        var now = api.Clock.GetUtcNow();
        var (abandoned, recent, attached, orphan) = (Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7());
        foreach (var file in new[] { abandoned, recent, attached, orphan })
        {
            await store.SaveAsync(FileRules.StorageKey(condoId, file), new MemoryStream(Png), default);
            // Every file is old enough to be checked against the tables.
            File.SetLastWriteTimeUtc(Path.Combine(api.FilesRoot, condoId.ToString("N"), file.ToString("N")), (now - TimeSpan.FromDays(3)).UtcDateTime);
        }

        await AddAsync(condoId,
            new DraftFile(abandoned, Key(phone), "foto.png", "image/png", Png.Length, now - ChatSession.IdleLimit - DraftFile.Grace - TimeSpan.FromMinutes(1)),
            new DraftFile(recent, Key(phone), "nova.png", "image/png", Png.Length, now - TimeSpan.FromMinutes(5)),
            new TicketAttachment(attached, ticketId, Guid.NewGuid(), "parede.png", "image/png", Png.Length, now - TimeSpan.FromDays(3)));

        var (deleted, orphans) = await api.Sweep.SweepAsync(default);
        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        var drafts = await scope.ServiceProvider.GetRequiredService<AppDbContext>().Set<DraftFile>().Select(d => d.Id).ToListAsync();

        Assert.Contains(FileRules.StorageKey(condoId, abandoned), deleted);
        Assert.Null(store.OpenRead(FileRules.StorageKey(condoId, abandoned)));
        Assert.Equal([recent], drafts);
        await using (var kept = store.OpenRead(FileRules.StorageKey(condoId, recent))) Assert.NotNull(kept);
        await using (var kept = store.OpenRead(FileRules.StorageKey(condoId, attached))) Assert.NotNull(kept);
        // A file no table refers to is reported and kept.
        Assert.Equal([FileRules.StorageKey(condoId, orphan)], orphans.Where(k => k.StartsWith(condoId.ToString("N"), StringComparison.Ordinal)));
        await using (var kept = store.OpenRead(FileRules.StorageKey(condoId, orphan))) Assert.NotNull(kept);
        Assert.DoesNotContain(FileRules.StorageKey(condoId, recent), deleted);
    }

    /// <summary>
    ///     Returns the key the directory keeps for a phone: the digits without the ninth digit of a Brazilian mobile.
    /// </summary>
    private static string Key(string whatsApp) => Sindico.Identity.Domain.Phone.Key(whatsApp)!;

    [Fact]
    public async Task A_job_queued_for_later_waits_for_its_time()
    {
        var (condoId, _) = await api.RegisterCondoAsync("Edifício Agendado", Mail("sindico"));
        var job = new LaterJob(Guid.NewGuid());
        await using (var scope = api.Services.CreateAsyncScope())
        {
            scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
            scope.ServiceProvider.GetRequiredService<Sindico.Common.Jobs.IJobQueue>().Enqueue(job, api.Clock.GetUtcNow() + TimeSpan.FromMinutes(10));
            await scope.ServiceProvider.GetRequiredService<AppDbContext>().SaveChangesAsync();
        }

        await api.Runner.RunDueAsync(LaterJob.Kind, CancellationToken.None);
        Assert.Equal(0, LaterJobHandler.TimesDone(job.Id));

        api.Clock.Advance(TimeSpan.FromMinutes(10));
        await api.JobsDoneAsync(condoId);
        await api.Runner.RunDueAsync(LaterJob.Kind, CancellationToken.None);
        Assert.Equal(1, LaterJobHandler.TimesDone(job.Id));
    }
}

/// <summary>
///     A job of the tests only, which counts how many times each one was done.
/// </summary>
public sealed record LaterJob(Guid Id) : Sindico.Common.Jobs.IJob
{
    public static string Kind => "test-later";
}

public sealed class LaterJobHandler : Sindico.Common.Jobs.IJobHandler<LaterJob>
{
    private static readonly System.Collections.Concurrent.ConcurrentDictionary<Guid, int> Done = new();

    public static int TimesDone(Guid id) => Done.GetValueOrDefault(id);

    public Task HandleAsync(LaterJob job, CancellationToken ct)
    {
        Done.AddOrUpdate(job.Id, 1, (_, n) => n + 1);
        return Task.CompletedTask;
    }
}
