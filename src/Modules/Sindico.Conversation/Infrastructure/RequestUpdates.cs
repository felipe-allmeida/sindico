using Sindico.Common.Audit;
using Sindico.Common.Conversation;
using Sindico.Common.Jobs;
using Sindico.Common.Security;
using Sindico.Conversation.Domain;
using Sindico.Persistence;
using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Localization;
using Microsoft.Extensions.Logging;

namespace Sindico.Conversation.Infrastructure;

/// <summary>
///     Tells one person what the team did on their request or booking.
/// </summary>
/// <remarks>
///     <para>
///         Who wrote in the last day is told right away. Anyone else is told when they next write, because the
///         channel only takes free text inside that window. A person without a registered phone is told nothing.
///     </para>
///     <para>
///         The person is recorded with <see cref="ISendOnce" /> before the message leaves, so a job taken again
///         after a stop never tells them twice.
///     </para>
/// </remarks>
public sealed class RequestUpdateSender(
    AppDbContext db, IPhoneDirectory phones, IChatSender sender, ISendOnce once, AuditContext audit, TimeProvider clock,
    IStringLocalizerFactory localization, ILogger<RequestUpdateSender> logger) : IJobHandler<RequestUpdate>, IJobHandler<BookingUpdate>
{
    public const int AnswerLength = 1500;

    public Task HandleAsync(RequestUpdate update, CancellationToken ct) =>
        TellAsync(update.UserId, texts => TextOf(update, texts), ct);

    /// <summary>
    ///     Tells who booked an area what the team decided, with the day as people write it and the reason when given.
    /// </summary>
    public Task HandleAsync(BookingUpdate update, CancellationToken ct) =>
        TellAsync(update.UserId, texts =>
        {
            var when = update.Date.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture) + (update.Shift.Length > 0 ? $" ({update.Shift})" : "");
            var key = update.Outcome switch
            {
                BookingOutcome.Confirmed => Replies.BookingConfirmed,
                BookingOutcome.Refused => Replies.BookingRefused,
                BookingOutcome.NotDrawn => Replies.BookingNotDrawn,
                BookingOutcome.GaveWay => Replies.BookingGaveWay,
                BookingOutcome.AreaRemoved => Replies.BookingAreaRemoved,
                BookingOutcome.AreaClosed => Replies.BookingAreaClosed,
                _ => Replies.BookingCancelled,
            };
            var text = string.Format(CultureInfo.CurrentCulture, texts[key].Value, update.AreaName, when);
            return update.Reason.Length > 0 ? text + "\n" + string.Format(CultureInfo.CurrentCulture, texts[Replies.BookingReason].Value, update.Reason) : text;
        }, ct);

    private static string TextOf(RequestUpdate update, IStringLocalizer texts) =>
        update.Answer is null
            ? string.Format(CultureInfo.CurrentCulture, texts[Replies.RequestResolved].Value, update.Number, update.Subject)
            : string.Format(CultureInfo.CurrentCulture, texts[Replies.RequestAnswered].Value, update.Number, update.Subject, ConversationEngine.Shorten(update.Answer, AnswerLength));

    private async Task TellAsync(Guid userId, Func<IStringLocalizer, string> write, CancellationToken ct)
    {
        audit.Source = "conversation";
        var person = (await phones.InCondoAsync(ct)).People.FirstOrDefault(p => p.UserId == userId);
        if (person is null) return;

        var text = write(localization.Create(typeof(Replies)));
        var now = clock.GetUtcNow();
        var session = await db.Set<ChatSession>().AsNoTracking().FirstOrDefaultAsync(s => s.PhoneKey == person.PhoneKey, ct);
        var rightAway = sender.IsConfigured && session is not null && session.CanBeWrittenTo(now);
        // Who will not be told now waits for it in the same save that records them.
        if (!rightAway) db.Add(new PendingUpdate(person.PhoneKey, text, now));
        if (!await once.FirstTimeAsync(userId.ToString("N"), ct)) return;
        if (!rightAway) return;

        if (await NoticeBroadcast.TryAsync(() => sender.SendAsync(session!.Address!, text, ct), logger, ct))
            db.Add(new ChatMessage(userId, fromPerson: false, text, 0, now));
        else
            db.Add(new PendingUpdate(person.PhoneKey, text, now));
        await db.SaveChangesAsync(ct);
    }
}
