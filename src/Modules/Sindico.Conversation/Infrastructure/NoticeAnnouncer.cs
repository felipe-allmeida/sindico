using System.Globalization;
using System.Threading.Channels;
using Sindico.Common.Audit;
using Sindico.Common.Conversation;
using Sindico.Common.Security;
using Sindico.Common.Tenancy;
using Sindico.Conversation.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Localization;
using Microsoft.Extensions.Logging;

namespace Sindico.Conversation.Infrastructure;

/// <summary>
///     Holds the notices waiting to be sent to the people of their condo.
/// </summary>
/// <remarks>
///     The line lives in memory. A notice published right before the server stops may not be sent; it stays on the
///     site and in the notices of the conversation either way.
/// </remarks>
public sealed class AnnouncementQueue : INoticeAnnouncer
{
    private readonly Channel<(Guid CondoId, Guid NoticeId)> _line = Channel.CreateUnbounded<(Guid, Guid)>();

    public ChannelReader<(Guid CondoId, Guid NoticeId)> Reader => _line.Reader;

    public void Announce(Guid condoId, Guid noticeId) => _line.Writer.TryWrite((condoId, noticeId));
}

/// <summary>
///     Sends one notice to every person of its condo who has a registered phone and may read notices.
/// </summary>
/// <remarks>
///     <para>
///         Who wrote in the last day gets the notice and its files right away. Anyone else gets the approved
///         template, when there is one, and the notice itself when they next write.
///     </para>
///     <para>
///         One instance handles one notice, in its own scope, because it sets the condo of that scope.
///     </para>
/// </remarks>
public sealed class NoticeBroadcast(
    AppDbContext db, IPhoneDirectory phones, INoticeBoard board, IChatSender sender, TenantContext tenant, AuditContext audit,
    TimeProvider clock, IStringLocalizerFactory localization)
{
    public async Task SendAsync(Guid condoId, Guid noticeId, CancellationToken ct)
    {
        tenant.Set(condoId);
        audit.Source = "conversation";
        var notice = (await board.ByIdsAsync([noticeId], ct)).FirstOrDefault();
        if (notice is null) return;

        var contacts = await phones.InCondoAsync(ct);
        var readers = contacts.People.Where(p => p.Permissions.Contains(Permissions.BuildingRead)).ToList();
        var keys = readers.Select(p => p.PhoneKey).ToList();
        var sessions = await db.Set<ChatSession>().AsNoTracking().Where(s => keys.Contains(s.PhoneKey)).ToDictionaryAsync(s => s.PhoneKey, ct);
        var messages = ConversationEngine.Announced(localization.Create(typeof(Replies)), contacts.CondoName, notice).ToList();

        var (sent, waiting, failed) = (0, 0, 0);
        foreach (var person in readers.DistinctBy(p => p.PhoneKey))
        {
            var now = clock.GetUtcNow();
            if (sender.IsConfigured && sessions.GetValueOrDefault(person.PhoneKey) is { } session && session.CanBeWrittenTo(now)
                && await DeliverAsync(session.Address!, messages, ct))
            {
                sent++;
                continue;
            }

            // The notice waits for the person. The template only tells them there is one.
            db.Add(new PendingNotice(person.PhoneKey, notice.Id, now));
            if (!sender.HasNoticeTemplate || await sender.SendNoticeTemplateAsync(person.Phone, contacts.CondoName, notice.Title, ct)) waiting++;
            else failed++;
        }

        db.Add(new Announcement(notice.Id, sent, waiting, failed, contacts.WithoutPhone, clock.GetUtcNow()));
        await db.SaveChangesAsync(ct);
    }

    private async Task<bool> DeliverAsync(string to, IReadOnlyList<ChatReply> messages, CancellationToken ct)
    {
        foreach (var message in messages)
        {
            var accepted = message.File is null
                ? await sender.SendAsync(to, message.Text, ct)
                : await sender.SendFileAsync(to, message.File, message.Text, ct);
            // A refused text means the person got nothing. A refused file after the text is only logged.
            if (!accepted && message.File is null) return false;
        }

        return true;
    }
}

/// <summary>
///     Takes the notices from the line and sends each one, in the background.
/// </summary>
public sealed class AnnouncementWorker(AnnouncementQueue queue, IServiceScopeFactory scopes, ILogger<AnnouncementWorker> logger) : BackgroundService
{
    /// <summary>
    ///     The culture of what is sent, the same every request of the site is answered in.
    /// </summary>
    public static readonly CultureInfo Culture = CultureInfo.GetCultureInfo("pt-BR");

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        (CultureInfo.CurrentCulture, CultureInfo.CurrentUICulture) = (Culture, Culture);
        await foreach (var (condoId, noticeId) in queue.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<NoticeBroadcast>().SendAsync(condoId, noticeId, stoppingToken);
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                logger.LogError(e, "A notice could not be sent on WhatsApp.");
            }
        }
    }
}

/// <summary>
///     Reads how the sending of notices went.
/// </summary>
public sealed class AnnouncementLog(AppDbContext db) : IAnnouncementLog
{
    public async Task<IReadOnlyDictionary<Guid, AnnouncementLine>> ForAsync(IReadOnlyCollection<Guid> noticeIds, CancellationToken ct)
    {
        var rows = await db.Set<Announcement>().AsNoTracking().Where(a => noticeIds.Contains(a.NoticeId)).OrderBy(a => a.Id).ToListAsync(ct);
        return rows.GroupBy(a => a.NoticeId).ToDictionary(g => g.Key, g => g.Last() is var a ? new AnnouncementLine(a.Sent, a.Waiting, a.Failed, a.NoPhone) : null!);
    }
}
