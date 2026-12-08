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
public sealed class RequestUpdateQueue : IRequestUpdates
{
    private readonly Channel<RequestUpdate> _line = Channel.CreateUnbounded<RequestUpdate>();

    public ChannelReader<RequestUpdate> Reader => _line.Reader;

    public void Tell(RequestUpdate update) => _line.Writer.TryWrite(update);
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

    public async Task SendAsync(RequestUpdate update, CancellationToken ct)
    {
        tenant.Set(update.CondoId);
        audit.Source = "conversation";
        var person = (await phones.InCondoAsync(ct)).People.FirstOrDefault(p => p.UserId == update.UserId);
        if (person is null) return;

        var texts = localization.Create(typeof(Replies));
        var text = update.Answer is null
            ? string.Format(CultureInfo.CurrentCulture, texts[Replies.RequestResolved].Value, update.Number, update.Subject)
            : string.Format(CultureInfo.CurrentCulture, texts[Replies.RequestAnswered].Value, update.Number, update.Subject, ConversationEngine.Shorten(update.Answer, AnswerLength));

        var now = clock.GetUtcNow();
        var session = await db.Set<ChatSession>().AsNoTracking().FirstOrDefaultAsync(s => s.PhoneKey == person.PhoneKey, ct);
        if (sender.IsConfigured && session is not null && session.CanBeWrittenTo(now) && await sender.SendAsync(session.Address!, text, ct))
            db.Add(new ChatMessage(update.UserId, fromPerson: false, text, 0, now));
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
                await scope.ServiceProvider.GetRequiredService<RequestUpdateSender>().SendAsync(update, stoppingToken);
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                logger.LogError("An update of a request could not be told on WhatsApp: {Kind}.", e.GetType().Name);
            }
        }
    }
}
