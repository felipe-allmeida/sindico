using System.Security.Cryptography;
using System.Text;
using Sindico.Building.Domain;
using Sindico.Common.Email;
using Sindico.Common.Jobs;
using Sindico.Common.Security;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Localization;
using Microsoft.Extensions.Logging;

namespace Sindico.Building.Infrastructure;

/// <summary>
///     Represents one reminder of the due date of an obligation, queued for the moment it goes out.
/// </summary>
/// <param name="ObligationId">The obligation.</param>
/// <param name="DueDate">The due date the reminder is about.</param>
/// <param name="LeadDays">The days of notice the obligation had when the reminder was queued.</param>
/// <param name="Stage">Whether it is the notice ahead or the reminder of the day.</param>
/// <remarks>
///     A reminder whose obligation no longer has this due date or these days of notice is dropped when its moment
///     comes, so doing, cancelling or dating the obligation needs no change to the queue.
/// </remarks>
public sealed record ObligationReminder(Guid ObligationId, DateOnly DueDate, int LeadDays, ReminderStage Stage) : IJob
{
    public static string Kind => "obligation-reminder";
}

/// <summary>
///     Queues the reminders of an obligation.
/// </summary>
public static class ObligationReminders
{
    /// <summary>
    ///     Queues the reminders of the current due date of the obligation, to be saved with it.
    /// </summary>
    /// <remarks>
    ///     An obligation with no due date, or closed, gets none; see <see cref="ReminderSchedule" /> for when each one
    ///     goes out.
    /// </remarks>
    public static void Schedule(IJobQueue queue, Obligation obligation, DateTimeOffset now)
    {
        if (obligation.IsClosed || obligation.DueDate is not { } due) return;
        foreach (var (stage, at) in ReminderSchedule.For(due, obligation.LeadDays, now))
            queue.Enqueue(new ObligationReminder(obligation.Id, due, obligation.LeadDays, stage), at);
    }
}

/// <summary>
///     E-mails the team of the condo that an obligation is about to be due, or is due today.
/// </summary>
/// <remarks>
///     <para>
///         The team is whoever handles the requests of the condo, the manager included. Without an e-mail service
///         the reminder is dropped quietly: the deadline still shows in the site.
///     </para>
///     <para>
///         Each address is recorded with <see cref="ISendOnce" /> before the e-mail leaves, by a hash of the
///         obligation, the due date, the stage and the address, since the record keeps at most 64 characters. The
///         record is checked against every job of the condo: recording the same renewal twice queues the reminders
///         twice, and a person still gets each one once.
///     </para>
/// </remarks>
public sealed class ObligationReminderSender(
    AppDbContext db, ITeamDirectory team, IEmailSender email, ISendOnce once, IStringLocalizer<ObligationReminderSender> text,
    IStringLocalizer<CatalogItem> catalog, ILogger<ObligationReminderSender> logger) : IJobHandler<ObligationReminder>
{
    /// <summary>
    ///     The subject of the notice ahead.
    /// </summary>
    /// <remarks>
    ///     <c>{0}</c> is the title of the obligation, <c>{1}</c> the due date and <c>{2}</c> the name of the condo.
    /// </remarks>
    public const string AheadSubject = "{0} is due on {1:dd/MM/yyyy} in {2}";

    /// <summary>
    ///     The subject of the reminder of the day.
    /// </summary>
    /// <remarks>
    ///     <c>{0}</c> is the title of the obligation and <c>{1}</c> the name of the condo.
    /// </remarks>
    public const string DueSubject = "{0} is due today in {1}";

    /// <summary>
    ///     The body of both reminders.
    /// </summary>
    /// <remarks>
    ///     <c>{0}</c> is the title of the obligation and <c>{1}</c> the due date.
    /// </remarks>
    public const string Body = "{0}\n\nDue date: {1:dd/MM/yyyy}.\n\nRecord it in Deadlines when it is done.";

    /// <summary>
    ///     The body of both reminders, for an obligation of the catalog.
    /// </summary>
    /// <remarks>
    ///     <c>{0}</c> is the title of the obligation, <c>{1}</c> the due date and <c>{2}</c> the law or standard
    ///     behind it.
    /// </remarks>
    public const string BodyWithBasis = "{0}\n\nDue date: {1:dd/MM/yyyy}.\nBasis: {2}\n\nRecord it in Deadlines when it is done.";

    public async Task HandleAsync(ObligationReminder job, CancellationToken ct)
    {
        var obligation = await db.Set<Obligation>().AsNoTracking().FirstOrDefaultAsync(o => o.Id == job.ObligationId, ct);
        if (obligation is null || obligation.IsClosed || obligation.DueDate != job.DueDate || obligation.LeadDays != job.LeadDays) return;
        if (!email.IsConfigured) return;

        var contacts = await team.HandlersAsync(ct);
        var subject = job.Stage == ReminderStage.Ahead
            ? text[AheadSubject, obligation.Title, job.DueDate, contacts.CondoName]
            : text[DueSubject, obligation.Title, contacts.CondoName];
        var body = ObligationCatalog.Find(obligation.CatalogKey) is { } item
            ? text[BodyWithBasis, obligation.Title, job.DueDate, catalog[item.Basis].Value]
            : text[Body, obligation.Title, job.DueDate];

        foreach (var to in contacts.Emails)
        {
            if (!await once.FirstTimeOfAnyJobAsync(Recipient(job, to), ct)) continue;
            try
            {
                await email.SendAsync(to, subject, body, ct);
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                logger.LogError("The reminder of an obligation could not be e-mailed: {Kind}.", e.GetType().Name);
            }
        }
    }

    private static string Recipient(ObligationReminder job, string address) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(
            $"{job.ObligationId:N}|{job.DueDate:yyyy-MM-dd}|{job.Stage}|{address.Trim().ToLowerInvariant()}")));
}
