using System.Globalization;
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
///     Tells a poll that just opened to every person who can vote in it and has a registered phone.
/// </summary>
/// <remarks>
///     <para>
///         Who wrote in the last day is told right away, with the question, until when it takes votes and how to
///         vote. Anyone else gets the approved template of the notices, when there is one, and the poll itself when
///         they next write.
///     </para>
///     <para>
///         The options do not go in the message sent right away: a number answered hours later would be read as one
///         of the options of the menu, not as a vote.
///     </para>
///     <para>
///         Each person is recorded with <see cref="ISendOnce" /> before anything leaves for them, so a sending taken
///         again after a stop never tells them twice.
///     </para>
/// </remarks>
public sealed class PollBroadcast(
    AppDbContext db, IPhoneDirectory phones, IBallotBox ballots, IChatSender sender, IMessageInterpreter interpreter, ISendOnce once,
    AuditContext audit, TimeProvider clock, IStringLocalizerFactory localization, ILogger<PollBroadcast> logger) : IJobHandler<PollAnnouncement>
{
    public async Task HandleAsync(PollAnnouncement job, CancellationToken ct)
    {
        audit.Source = "conversation";
        if (await ballots.CallAsync(job.PollId, ct) is not { } poll) return;

        var contacts = await phones.InCondoAsync(ct);
        var voters = contacts.People.Where(p => poll.Voters.Contains(p.UserId) && p.Permissions.Contains(Permissions.BuildingRead))
            .DistinctBy(p => p.PhoneKey).ToList();
        var keys = voters.Select(p => p.PhoneKey).ToList();
        var sessions = await db.Set<ChatSession>().AsNoTracking().Where(s => keys.Contains(s.PhoneKey)).ToDictionaryAsync(s => s.PhoneKey, ct);
        var texts = localization.Create(typeof(Replies));
        var text = ConversationEngine.Announced(texts, contacts.CondoName, poll.Question, poll.Explanation, poll.EndsAt, !interpreter.IsConfigured);
        var title = string.Format(CultureInfo.CurrentCulture, texts[Replies.PollTitle].Value, poll.Question);

        foreach (var person in voters)
        {
            var now = clock.GetUtcNow();
            var session = sessions.GetValueOrDefault(person.PhoneKey);
            var rightAway = sender.IsConfigured && session is not null && session.CanBeWrittenTo(now);
            var pending = new PendingPoll(person.PhoneKey, job.PollId, now);
            // Who will not be told now waits for it in the same save that records them.
            if (!rightAway) db.Add(pending);
            if (!await once.FirstTimeAsync(person.UserId.ToString("N"), ct))
            {
                db.Entry(pending).State = EntityState.Detached;
                continue;
            }

            if (rightAway)
            {
                if (await NoticeBroadcast.TryAsync(() => sender.SendAsync(session!.Address!, text, ct), logger, ct)) continue;
                db.Add(pending);
                await db.SaveChangesAsync(ct);
            }

            // The poll waits for the person. The template only tells them there is one.
            if (sender.HasNoticeTemplate)
                await NoticeBroadcast.TryAsync(() => sender.SendNoticeTemplateAsync(person.Phone, contacts.CondoName, title, ct), logger, ct);
        }
    }
}
