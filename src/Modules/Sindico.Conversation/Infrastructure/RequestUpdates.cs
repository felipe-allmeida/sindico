using Sindico.Common.Audit;
using Sindico.Common.Conversation;
using Sindico.Common.Security;
using Sindico.Common.Tenancy;
using Sindico.Conversation.Domain;
using Sindico.Persistence;
using System.Globalization;
using System.Threading.Channels;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Localization;
using Microsoft.Extensions.Logging;

namespace Sindico.Conversation.Infrastructure;

/// <summary>
///     Holds what the team did on requests, waiting to be told to who opened them.
/// </summary>
/// <remarks>
///     The line lives in memory. Something done right before the server stops may not be told; it stays on the
///     site and in the requests of the conversation either way.
/// </remarks>
public sealed class RequestUpdateQueue : IRequestUpdates, IBookingUpdates
{
    private readonly Channel<object> _line = Channel.CreateUnbounded<object>();

    public ChannelReader<object> Reader => _line.Reader;

    public void Tell(RequestUpdate update) => _line.Writer.TryWrite(update);

    public void Tell(BookingUpdate update) => _line.Writer.TryWrite(update);
}

/// <summary>
///     Tells one person what the team did on their request.
/// </summary>
/// <remarks>
///     Who wrote in the last day is told right away. Anyone else is told when they next write, because the channel
///     only takes free text inside that window. A person without a registered phone is told nothing.
/// </remarks>
public sealed class RequestUpdateSender(
    AppDbContext db, IPhoneDirectory phones, IChatSender sender, TenantContext tenant, AuditContext audit, TimeProvider clock,
    IStringLocalizerFactory localization)
{
    public const int AnswerLength = 1500;

    public Task SendAsync(RequestUpdate update, CancellationToken ct) =>
        TellAsync(update.CondoId, update.UserId, texts => TextOf(update, texts), ct);

    /// <summary>
    ///     Tells who booked an area what the team decided, with the day as people write it and the reason when given.
    /// </summary>
    public Task SendAsync(BookingUpdate update, CancellationToken ct) =>
        TellAsync(update.CondoId, update.UserId, texts =>
        {
            var when = update.Date.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture) + (update.Shift.Length > 0 ? $" ({update.Shift})" : "");
            var key = update.Outcome switch
            {
                BookingOutcome.Confirmed => Replies.BookingConfirmed,
                BookingOutcome.Refused => Replies.BookingRefused,
                BookingOutcome.NotDrawn => Replies.BookingNotDrawn,
                BookingOutcome.GaveWay => Replies.BookingGaveWay,
                _ => Replies.BookingCancelled,
            };
            var text = string.Format(CultureInfo.CurrentCulture, texts[key].Value, update.AreaName, when);
            return update.Reason.Length > 0 ? text + "\n" + string.Format(CultureInfo.CurrentCulture, texts[Replies.BookingReason].Value, update.Reason) : text;
        }, ct);

    private static string TextOf(RequestUpdate update, IStringLocalizer texts) =>
        update.Answer is null
            ? string.Format(CultureInfo.CurrentCulture, texts[Replies.RequestResolved].Value, update.Number, update.Subject)
            : string.Format(CultureInfo.CurrentCulture, texts[Replies.RequestAnswered].Value, update.Number, update.Subject, ConversationEngine.Shorten(update.Answer, AnswerLength));

    private async Task TellAsync(Guid condoId, Guid userId, Func<IStringLocalizer, string> write, CancellationToken ct)
    {
        tenant.Set(condoId);
        audit.Source = "conversation";
        var person = (await phones.InCondoAsync(ct)).People.FirstOrDefault(p => p.UserId == userId);
        if (person is null) return;

        var text = write(localization.Create(typeof(Replies)));
        var now = clock.GetUtcNow();
        var session = await db.Set<ChatSession>().AsNoTracking().FirstOrDefaultAsync(s => s.PhoneKey == person.PhoneKey, ct);
        if (sender.IsConfigured && session is not null && session.CanBeWrittenTo(now) && await sender.SendAsync(session.Address!, text, ct))
            db.Add(new ChatMessage(userId, fromPerson: false, text, 0, now));
        else
            db.Add(new PendingUpdate(person.PhoneKey, text, now));
        await db.SaveChangesAsync(ct);
    }
}

/// <summary>
///     Takes what the team did from the line and tells each person, in the background.
/// </summary>
public sealed class RequestUpdateWorker(RequestUpdateQueue queue, IServiceScopeFactory scopes, ILogger<RequestUpdateWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        (CultureInfo.CurrentCulture, CultureInfo.CurrentUICulture) = (AnnouncementWorker.Culture, AnnouncementWorker.Culture);
        await foreach (var update in queue.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                var sender = scope.ServiceProvider.GetRequiredService<RequestUpdateSender>();
                await (update is BookingUpdate booking ? sender.SendAsync(booking, stoppingToken) : sender.SendAsync((RequestUpdate)update, stoppingToken));
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                logger.LogError("An update of a request could not be told on WhatsApp: {Kind}.", e.GetType().Name);
            }
        }
    }
}
