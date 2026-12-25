using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Building.Domain;
using Sindico.Building.Infrastructure;
using Sindico.Common.Email;
using Sindico.Common.Tenancy;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Sindico.Persistence.Jobs;
using Sindico.Persistence.Migrations;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.IntegrationTests;

/// <summary>
///     Checks the e-mails that remind the team of the deadlines of the building.
/// </summary>
/// <remarks>
///     The tests move the shared fake clock forward by whole days, so they set each due date from the clock at the
///     moment and never assume what day it is.
/// </remarks>
[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class ObligationReminderTests(ApiFixture api)
{
    private static string Mail(string prefix) => $"{prefix}-{Guid.NewGuid():N}@exemplo.test";
    private static string Iso(DateOnly date) => date.ToString("yyyy-MM-dd");

    private async Task<(Guid CondoId, HttpClient Manager, string[] Team)> NewCondoAsync(string name)
    {
        var (managerEmail, staffEmail) = (Mail("sindico"), Mail("zelador"));
        var (condoId, _) = await api.RegisterCondoAsync(name, managerEmail);
        await api.AddMemberAsync(condoId, staffEmail, Role.Staff);
        await api.AddMemberAsync(condoId, Mail("morador"), Role.Resident);
        return (condoId, await api.LoginAsync(managerEmail), [managerEmail, staffEmail]);
    }

    private static async Task<Guid> CreateAsync(HttpClient client, string title, DateOnly due, int leadDays = 30, int recurrence = 12)
    {
        var response = await client.PostAsJsonAsync("/building/obligations",
            new { title, category = "Inspection", dueDate = Iso(due), recurrenceMonths = recurrence, notes = "", leadDays });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    private List<SentEmail> Reminders(string title) =>
        [.. api.Emails.Sent.Where(m => m.Subject.StartsWith(title, StringComparison.Ordinal))];

    /// <summary>
    ///     Moves the clock and waits for the runner of the test server to send the reminders that became due.
    /// </summary>
    /// <remarks>
    ///     The runner is left to do them, not called from the test, because it is the runner that writes them in
    ///     Portuguese.
    /// </remarks>
    private async Task AdvanceAsync(Guid condoId, TimeSpan by)
    {
        api.Clock.Advance(by);
        await DueRemindersDoneAsync(condoId);
    }

    /// <summary>
    ///     Waits until the reminders of a condo whose moment came are done, leaving those still to come.
    /// </summary>
    private async Task DueRemindersDoneAsync(Guid condoId)
    {
        for (var i = 0; i < 200; i++)
        {
            await using var scope = api.Services.CreateAsyncScope();
            scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
            // Wakes the runner as a save would, since it may be waiting on the fake clock.
            api.Services.GetRequiredService<JobSignal>().Notify();
            var now = api.Clock.GetUtcNow();
            if (!await scope.ServiceProvider.GetRequiredService<AppDbContext>().Set<QueuedJob>()
                    .AnyAsync(j => j.Kind == ObligationReminder.Kind && j.DoneAt == null && j.GaveUpAt == null && j.NextAttemptAt <= now))
                return;
            await Task.Delay(50);
        }

        throw new TimeoutException("The reminders were not sent.");
    }

    private async Task<int> WaitingRemindersAsync(Guid condoId)
    {
        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().Set<QueuedJob>()
            .CountAsync(j => j.Kind == ObligationReminder.Kind && j.DoneAt == null && j.GaveUpAt == null);
    }

    [Fact]
    public async Task A_reminder_goes_ahead_and_on_the_day_once_each()
    {
        var (condoId, manager, team) = await NewCondoAsync("Edifício Lembrete");
        var title = $"Laudo {Guid.NewGuid():N}";
        var due = api.Today.AddDays(3);
        await CreateAsync(manager, title, due, leadDays: 2);
        Assert.Equal(2, await WaitingRemindersAsync(condoId));

        await AdvanceAsync(condoId, TimeSpan.FromDays(1));
        var ahead = Reminders(title);
        Assert.Equal(team.Order(StringComparer.Ordinal), ahead.Select(m => m.To).Order(StringComparer.Ordinal));
        Assert.All(ahead, m => Assert.Equal($"{title} vence em {due:dd/MM/yyyy} no Edifício Lembrete", m.Subject));
        Assert.All(ahead, m => Assert.Contains("Registre em Prazos quando for feito.", m.Body));

        await AdvanceAsync(condoId, TimeSpan.FromHours(1));
        Assert.Equal(2, Reminders(title).Count);

        await AdvanceAsync(condoId, TimeSpan.FromDays(2));
        var today = Reminders(title).Skip(2).ToList();
        Assert.Equal(team.Order(StringComparer.Ordinal), today.Select(m => m.To).Order(StringComparer.Ordinal));
        Assert.All(today, m => Assert.Equal($"{title} vence hoje no Edifício Lembrete", m.Subject));
        Assert.Equal(0, await WaitingRemindersAsync(condoId));
    }

    [Fact]
    public async Task A_completed_obligation_is_not_reminded_of_its_old_due_date()
    {
        var (condoId, manager, _) = await NewCondoAsync("Edifício Concluído");
        var title = $"Extintores {Guid.NewGuid():N}";
        var id = await CreateAsync(manager, title, api.Today.AddDays(3), leadDays: 2, recurrence: 6);
        Assert.Equal(HttpStatusCode.OK,
            (await manager.PutAsJsonAsync($"/building/obligations/{id}/completion", new { company = "Empresa Modelo", doneOn = Iso(api.Today), note = "" })).StatusCode);

        await AdvanceAsync(condoId, TimeSpan.FromDays(3));

        Assert.Empty(Reminders(title));
        Assert.Equal(2, await WaitingRemindersAsync(condoId));
    }

    [Fact]
    public async Task A_renewal_recorded_twice_reminds_each_person_once()
    {
        var (condoId, manager, team) = await NewCondoAsync("Edifício Repetido");
        var title = $"Portão {Guid.NewGuid():N}";
        var id = await CreateAsync(manager, title, api.Today.AddDays(3), leadDays: 2, recurrence: 1);
        for (var i = 0; i < 2; i++)
            Assert.Equal(HttpStatusCode.OK,
                (await manager.PutAsJsonAsync($"/building/obligations/{id}/completion", new { company = "Empresa Modelo", doneOn = Iso(api.Today), note = "" })).StatusCode);
        var due = api.Today.AddMonths(1);

        await AdvanceAsync(condoId, TimeSpan.FromDays(due.DayNumber - api.Today.DayNumber + 1));

        var sent = Reminders(title);
        Assert.Equal(team.Length * 2, sent.Count);
        Assert.All(sent.GroupBy(m => (m.To, m.Subject)), g => Assert.Single(g));
    }

    [Fact]
    public async Task A_corrected_deadline_is_reminded_only_of_its_new_date()
    {
        var (condoId, manager, team) = await NewCondoAsync("Edifício Corrigido");
        var title = $"Laudo {Guid.NewGuid():N}";
        var id = await CreateAsync(manager, title, api.Today.AddDays(3), leadDays: 2);
        var due = api.Today.AddDays(8);
        object Body(DateOnly dueDate, string notes) =>
            new { title, category = "Inspection", dueDate = Iso(dueDate), recurrenceMonths = 12, notes, leadDays = 2 };

        Assert.Equal(HttpStatusCode.OK, (await manager.PutAsJsonAsync($"/building/obligations/{id}", Body(due, ""))).StatusCode);
        Assert.Equal(4, await WaitingRemindersAsync(condoId));
        Assert.Equal(HttpStatusCode.OK, (await manager.PutAsJsonAsync($"/building/obligations/{id}", Body(due, "Só a observação mudou."))).StatusCode);
        Assert.Equal(4, await WaitingRemindersAsync(condoId));

        await AdvanceAsync(condoId, TimeSpan.FromDays(3));
        Assert.Empty(Reminders(title));
        Assert.Equal(2, await WaitingRemindersAsync(condoId));

        await AdvanceAsync(condoId, TimeSpan.FromDays(3));
        var ahead = Reminders(title);
        Assert.Equal(team.Order(StringComparer.Ordinal), ahead.Select(m => m.To).Order(StringComparer.Ordinal));
        Assert.All(ahead, m => Assert.Equal($"{title} vence em {due:dd/MM/yyyy} no Edifício Corrigido", m.Subject));

        await AdvanceAsync(condoId, TimeSpan.FromDays(2));
        var today = Reminders(title).Skip(2).ToList();
        Assert.Equal(2, today.Count);
        Assert.All(today, m => Assert.Equal($"{title} vence hoje no Edifício Corrigido", m.Subject));
        Assert.Equal(0, await WaitingRemindersAsync(condoId));
    }

    [Fact]
    public async Task Setting_a_past_due_date_sends_nothing()
    {
        var (condoId, manager, _) = await NewCondoAsync("Edifício Atrasado");
        var created = await manager.PostAsJsonAsync("/building/obligations/catalog", new { keys = new[] { "grease-trap" } });
        var id = (await created.Content.ReadFromJsonAsync<JsonElement>())[0].GetProperty("id").GetGuid();

        Assert.Equal(HttpStatusCode.OK,
            (await manager.PutAsJsonAsync($"/building/obligations/{id}/due-date", new { dueDate = Iso(api.Today.AddDays(-1)) })).StatusCode);

        Assert.Equal(0, await WaitingRemindersAsync(condoId));
    }

    [Fact]
    public async Task A_reminder_reaches_only_its_own_condo()
    {
        var (alphaId, alpha, alphaTeam) = await NewCondoAsync("Edifício Alfa");
        var (betaId, beta, betaTeam) = await NewCondoAsync("Edifício Beta");
        var title = $"Seguro {Guid.NewGuid():N}";
        await CreateAsync(alpha, title, api.Today.AddDays(1), leadDays: 0);
        await CreateAsync(beta, title, api.Today.AddDays(1), leadDays: 0);

        await AdvanceAsync(alphaId, TimeSpan.FromDays(1));
        await DueRemindersDoneAsync(betaId);

        var sent = Reminders(title);
        Assert.Equal(4, sent.Count);
        Assert.All(sent.Where(m => alphaTeam.Contains(m.To)), m => Assert.EndsWith("Edifício Alfa", m.Subject));
        Assert.All(sent.Where(m => betaTeam.Contains(m.To)), m => Assert.EndsWith("Edifício Beta", m.Subject));
        Assert.Equal(4, sent.Count(m => alphaTeam.Contains(m.To) || betaTeam.Contains(m.To)));
    }

    [Fact]
    public async Task Without_email_the_reminder_is_skipped_quietly()
    {
        var (condoId, manager, team) = await NewCondoAsync("Edifício Sem E-mail");
        var title = $"Para-raios {Guid.NewGuid():N}";
        var id = await CreateAsync(manager, title, api.Today.AddDays(5));

        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        scope.ServiceProvider.GetRequiredService<JobScope>().JobId = Guid.NewGuid();
        var sender = ActivatorUtilities.CreateInstance<ObligationReminderSender>(scope.ServiceProvider, new UnconfiguredEmail());
        await sender.HandleAsync(new ObligationReminder(id, api.Today.AddDays(5), 30, ReminderStage.Due), CancellationToken.None);

        Assert.Empty(Reminders(title));
    }

    [Fact]
    public async Task Existing_obligations_get_their_reminders_from_the_migration()
    {
        var (condoId, manager, _) = await NewCondoAsync("Edifício Antigo");
        var far = await CreateAsync(manager, "Laudo antigo", api.Today.AddDays(90), leadDays: 30);
        var near = await CreateAsync(manager, "Seguro antigo", api.Today.AddDays(10), leadDays: 30);
        var past = await CreateAsync(manager, "Vencido", api.Today.AddDays(-2), leadDays: 30);
        var now = api.Clock.GetUtcNow();

        await using var scope = api.Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await using var transaction = await db.Database.BeginTransactionAsync();
        await db.Set<QueuedJob>().Where(j => j.Kind == ObligationReminder.Kind).ExecuteDeleteAsync();
        // Raw SQL with no parameters: its braces are doubled, since EF reads them as placeholders.
        await db.Database.ExecuteSqlRawAsync(_20261217230949_ObligationCatalog.ScheduleReminders($"'{now:O}'").Replace("{", "{{").Replace("}", "}}"));
        var jobs = await db.Set<QueuedJob>().AsNoTracking().Where(j => j.Kind == ObligationReminder.Kind).ToListAsync();
        await transaction.RollbackAsync();

        var read = jobs.Select(j => (Job: JsonSerializer.Deserialize<ObligationReminder>(j.Payload)!, j.NextAttemptAt)).ToList();
        Assert.DoesNotContain(read, r => r.Job.ObligationId == past);
        foreach (var (id, due) in new[] { (far, api.Today.AddDays(90)), (near, api.Today.AddDays(10)) })
        {
            var expected = ReminderSchedule.For(due, 30, now);
            var actual = read.Where(r => r.Job.ObligationId == id).OrderBy(r => r.Job.Stage).ToList();
            Assert.Equal(expected.Select(e => e.Stage), actual.Select(a => a.Job.Stage));
            Assert.All(actual, a => Assert.Equal((due, 30), (a.Job.DueDate, a.Job.LeadDays)));
            Assert.Equal(expected.Select(e => e.At), actual.Select(a => a.NextAttemptAt));
        }
    }

    private sealed class UnconfiguredEmail : IEmailSender
    {
        public bool IsConfigured => false;

        public Task SendAsync(string to, string subject, string body, CancellationToken ct) =>
            throw new InvalidOperationException("No e-mail goes out without a sender.");
    }
}
