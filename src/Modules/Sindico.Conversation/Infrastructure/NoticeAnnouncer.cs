using Sindico.Common.Audit;
using Sindico.Common.Conversation;
using Sindico.Common.Email;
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
///         Who receives is read when the sending starts, not when the notice was written. A notice that was cancelled,
///         or whose time is no longer the one the job carries, is not sent.
///     </para>
///     <para>
///         Who wrote in the last day gets the notice right away, in one message with its first file. Anyone else
///         gets the approved template, when there is one, and the notice itself when they next write.
///     </para>
///     <para>
///         After the phones, the whole notice goes by e-mail to who WhatsApp did not take it to: who has no phone, who
///         the channel refused, who got only the template and, when the text was cut, everyone. Nobody gets the
///         e-mail twice (<see cref="IMemberMailer" />). Without a provider of e-mail nothing is sent, and who was
///         not reached on WhatsApp counts as missed.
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
    IStringLocalizerFactory localization, Microsoft.Extensions.Options.IOptions<Sindico.Common.Site.SiteOptions> site,
    IMemberMailer mailer, ILogger<NoticeBroadcast> logger) : IJobHandler<NoticeAnnouncement>
{
    public async Task HandleAsync(NoticeAnnouncement job, CancellationToken ct)
    {
        audit.Source = "conversation";
        // The notice is marked as going out here: from now on the team can no longer edit or cancel it.
        if (await board.TakeAsync(job.NoticeId, job.ScheduledFor, ct) is not { } notice) return;
        // The counts are written in the last save of the sending, before the job is marked done: a job taken again
        // after that save has nobody left to reach.
        if (await db.Set<Announcement>().AnyAsync(a => a.NoticeId == notice.Id, ct)) return;

        var contacts = await phones.InCondoAsync(ct);
        var readers = Readers(contacts);
        var keys = readers.Select(p => p.PhoneKey).ToList();
        var sessions = await db.Set<ChatSession>().AsNoTracking().Where(s => keys.Contains(s.PhoneKey)).ToDictionaryAsync(s => s.PhoneKey, ct);
        var texts = localization.Create(typeof(Replies));
        var panel = site.Value.AddressOf(ConversationEngine.NoticesScreen);
        var messages = ConversationEngine.Announced(texts, contacts.CondoName, notice, panel);
        var reached = await db.Set<NoticeDelivery>().Where(d => d.NoticeId == notice.Id).ToDictionaryAsync(d => d.PhoneKey, ct);

        foreach (var person in readers.Where(p => !reached.ContainsKey(p.PhoneKey)))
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
        var announcement = new Announcement(notice.Id, outcomes.Count(o => o == NoticeOutcome.Sent), outcomes.Count(o => o == NoticeOutcome.Waiting),
            outcomes.Count(o => o is NoticeOutcome.Failed or NoticeOutcome.Sending), contacts.WithoutPhone, clock.GetUtcNow());

        // Who got nothing on WhatsApp goes first and apart, so that how many got the notice by no way at all is
        // counted exactly. Then who got it there, but not the whole text.
        var (unreached, partly) = ByEmail(contacts, readers, reached, notice.Body.Length > ConversationEngine.AnnouncedBodyLength);
        var (subject, body) = ConversationEngine.AnnouncedByEmail(texts, contacts.CondoName, notice, panel);
        var message = $"notice:{notice.Id:N}";
        var first = await mailer.SendAsync(message, unreached, subject, body, ct);
        var second = await mailer.SendAsync(message, partly, subject, body, ct);
        announcement.Emailed(first.Sent + second.Sent, first.Failed + second.Failed, unreached.Count - first.Sent);

        db.Add(announcement);
        // Once the counts are written, who received what is not kept.
        db.RemoveRange(reached.Values);
        await db.SaveChangesAsync(ct);
    }

    /// <summary>
    ///     Returns who the notice goes to by e-mail: who got nothing on WhatsApp, and who got it there without the
    ///     whole text.
    /// </summary>
    /// <param name="contacts">The people of the condo.</param>
    /// <param name="readers">The phones the notice was sent to.</param>
    /// <param name="reached">How the sending to each phone ended.</param>
    /// <param name="cut">Whether the text was too long to go whole on WhatsApp.</param>
    public static (IReadOnlyList<Guid> Unreached, IReadOnlyList<Guid> Partly) ByEmail(
        CondoContacts contacts, IReadOnlyList<PhoneContact> readers, IReadOnlyDictionary<string, NoticeDelivery> reached, bool cut)
    {
        NoticeOutcome? Of(PhoneContact person) => reached.GetValueOrDefault(person.PhoneKey)?.Outcome;
        List<Guid> unreached = [
            .. contacts.PeopleWithoutPhone.Where(p => p.Permissions.Contains(Permissions.BuildingRead)).Select(p => p.UserId),
            .. readers.Where(p => Of(p) is not (NoticeOutcome.Sent or NoticeOutcome.Waiting)).Select(p => p.UserId),
        ];
        List<Guid> partly = [.. readers.Where(p => Of(p) == NoticeOutcome.Waiting || (cut && Of(p) == NoticeOutcome.Sent)).Select(p => p.UserId)];
        return ([.. unreached.Distinct()], [.. partly.Distinct().Except(unreached)]);
    }

    /// <summary>
    ///     Returns the phones a notice goes to: one for each number registered to someone who may read notices.
    /// </summary>
    internal static IReadOnlyList<PhoneContact> Readers(CondoContacts contacts) =>
        [.. contacts.People.Where(p => p.Permissions.Contains(Permissions.BuildingRead)).DistinctBy(p => p.PhoneKey)];

    private async Task<bool> DeliverAsync(string to, IReadOnlyList<ChatReply> messages, CancellationToken ct)
    {
        foreach (var message in messages)
        {
            var accepted = await TryAsync(() => message.File is null
                ? sender.SendAsync(to, message.Text, ct)
                : sender.SendFileAsync(to, message.File, message.Text, ct), logger, ct);
            // A refused message that carries the text means the person got nothing. A refused file after the text
            // is only logged.
            if (!accepted && message.Text.Length > 0) return false;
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
public sealed class AnnouncementLog(AppDbContext db, IPhoneDirectory phones, IChatSender sender, IMemberMailer mailer, TimeProvider clock) : IAnnouncementLog
{
    public async Task<AnnouncementReach> ReachAsync(CancellationToken ct)
    {
        var contacts = await phones.InCondoAsync(ct);
        var readers = NoticeBroadcast.Readers(contacts);
        if (!mailer.IsConfigured) return new AnnouncementReach(readers.Count, contacts.WithoutPhone);

        // The same rule of the sending: who cannot be written to right now gets only the title on WhatsApp.
        var keys = readers.Select(p => p.PhoneKey).ToList();
        var now = clock.GetUtcNow();
        var open = sender.IsConfigured
            ? (await db.Set<ChatSession>().AsNoTracking().Where(s => keys.Contains(s.PhoneKey)).ToListAsync(ct)).Count(s => s.CanBeWrittenTo(now))
            : 0;
        var withoutPhone = contacts.PeopleWithoutPhone.Count(p => p.Permissions.Contains(Permissions.BuildingRead));
        return new AnnouncementReach(readers.Count, contacts.WithoutPhone, withoutPhone + readers.Count - open, EmailOn: true);
    }

    public async Task<IReadOnlyDictionary<Guid, AnnouncementLine>> ForAsync(IReadOnlyCollection<Guid> noticeIds, CancellationToken ct)
    {
        var rows = await db.Set<Announcement>().AsNoTracking().Where(a => noticeIds.Contains(a.NoticeId)).OrderBy(a => a.Id).ToListAsync(ct);
        return rows.GroupBy(a => a.NoticeId).ToDictionary(g => g.Key, g => g.Last() is var a ? new AnnouncementLine(a.Sent, a.Waiting, a.Failed, a.NoPhone, a.EmailSent, a.EmailFailed, a.Missed) : null!);
    }
}
