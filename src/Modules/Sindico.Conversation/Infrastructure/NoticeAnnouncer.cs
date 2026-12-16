using Sindico.Common.Audit;
using Sindico.Common.Conversation;
using Sindico.Common.Jobs;
using Sindico.Common.Security;
using Sindico.Conversation.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Localization;
using Microsoft.Extensions.Logging;

namespace Sindico.Conversation.Infrastructure;

/// <summary>
///     Sends one notice to every person of its condo who has a registered phone and may read notices.
/// </summary>
/// <remarks>
///     <para>
///         Who wrote in the last day gets the notice and its files right away. Anyone else gets the approved
///         template, when there is one, and the notice itself when they next write.
///     </para>
///     <para>
///         Each phone is recorded (<see cref="NoticeDelivery" />) before anything leaves for it, so a sending taken
///         again after a stop goes on from where it was and never sends twice to the same phone. A phone whose sending
///         was cut by the stop gets nothing more and counts as failed. A notice whose counts are already written was
///         sent to the end and is not sent again.
///     </para>
/// </remarks>
public sealed class NoticeBroadcast(
    AppDbContext db, IPhoneDirectory phones, INoticeBoard board, IChatSender sender, AuditContext audit, TimeProvider clock,
    IStringLocalizerFactory localization, ILogger<NoticeBroadcast> logger) : IJobHandler<NoticeAnnouncement>
{
    public async Task HandleAsync(NoticeAnnouncement job, CancellationToken ct)
    {
        audit.Source = "conversation";
        var notice = (await board.ByIdsAsync([job.NoticeId], ct)).FirstOrDefault();
        if (notice is null) return;
        // The counts are written in the last save of the sending, before the job is marked done: a job taken again
        // after that save has nobody left to reach.
        if (await db.Set<Announcement>().AnyAsync(a => a.NoticeId == notice.Id, ct)) return;

        var contacts = await phones.InCondoAsync(ct);
        var readers = contacts.People.Where(p => p.Permissions.Contains(Permissions.BuildingRead)).ToList();
        var keys = readers.Select(p => p.PhoneKey).ToList();
        var sessions = await db.Set<ChatSession>().AsNoTracking().Where(s => keys.Contains(s.PhoneKey)).ToDictionaryAsync(s => s.PhoneKey, ct);
        var messages = ConversationEngine.Announced(localization.Create(typeof(Replies)), contacts.CondoName, notice).ToList();
        var reached = await db.Set<NoticeDelivery>().Where(d => d.NoticeId == notice.Id).ToDictionaryAsync(d => d.PhoneKey, ct);

        foreach (var person in readers.DistinctBy(p => p.PhoneKey).Where(p => !reached.ContainsKey(p.PhoneKey)))
        {
            var now = clock.GetUtcNow();
            var session = sessions.GetValueOrDefault(person.PhoneKey);
            var rightAway = sender.IsConfigured && session is not null && session.CanBeWrittenTo(now);
            var delivery = new NoticeDelivery(notice.Id, person.PhoneKey, now);
            db.Add(delivery);
            // Who will not get it now waits for it in the same save that records the phone.
            if (!rightAway) db.Add(new PendingNotice(person.PhoneKey, notice.Id, now));
            await db.SaveChangesAsync(ct);
            reached[person.PhoneKey] = delivery;

            if (rightAway && await DeliverAsync(session!.Address!, messages, ct))
            {
                delivery.Finish(NoticeOutcome.Sent);
            }
            else
            {
                if (rightAway) db.Add(new PendingNotice(person.PhoneKey, notice.Id, clock.GetUtcNow()));
                // The notice waits for the person. The template only tells them there is one.
                delivery.Finish(!sender.HasNoticeTemplate || await TryAsync(() => sender.SendNoticeTemplateAsync(person.Phone, contacts.CondoName, notice.Title, ct), logger, ct)
                    ? NoticeOutcome.Waiting
                    : NoticeOutcome.Failed);
            }

            await db.SaveChangesAsync(ct);
        }

        var outcomes = reached.Values.Select(d => d.Outcome).ToList();
        db.Add(new Announcement(notice.Id, outcomes.Count(o => o == NoticeOutcome.Sent), outcomes.Count(o => o == NoticeOutcome.Waiting),
            outcomes.Count(o => o is NoticeOutcome.Failed or NoticeOutcome.Sending), contacts.WithoutPhone, clock.GetUtcNow()));
        // Once the counts are written, who received what is not kept.
        db.RemoveRange(reached.Values);
        await db.SaveChangesAsync(ct);
    }

    private async Task<bool> DeliverAsync(string to, IReadOnlyList<ChatReply> messages, CancellationToken ct)
    {
        foreach (var message in messages)
        {
            var accepted = await TryAsync(() => message.File is null
                ? sender.SendAsync(to, message.Text, ct)
                : sender.SendFileAsync(to, message.File, message.Text, ct), logger, ct);
            // A refused text means the person got nothing. A refused file after the text is only logged.
            if (!accepted && message.File is null) return false;
        }

        return true;
    }

    /// <summary>
    ///     Returns whether the channel accepted a message, counting a failure to reach it as a refusal.
    /// </summary>
    /// <remarks>
    ///     The recipient is already recorded, so trying the whole job again would skip them anyway. Only the stop of
    ///     the server goes through.
    /// </remarks>
    internal static async Task<bool> TryAsync(Func<Task<bool>> send, ILogger logger, CancellationToken ct)
    {
        try
        {
            return await send();
        }
        catch (Exception e) when (e is not OperationCanceledException || !ct.IsCancellationRequested)
        {
            logger.LogError("A WhatsApp message could not reach the channel: {Error}.", e.GetType().Name);
            return false;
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
