using Sindico.Common.Conversation;
using Sindico.Common.Endpoints;
using Sindico.Common.Security;
using Sindico.Conversation.Domain;
using Sindico.Conversation.Infrastructure;
using Sindico.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Sindico.Conversation.Endpoints.Webhooks;

public sealed class ReceiveMetaWebhook : IEndpoint
{
    public const int MaxBodyBytes = 1024 * 1024;

    /// <summary>
    ///     How many calls one client address may make.
    /// </summary>
    /// <remarks>
    ///     Meta sends every message of every building from a few addresses, so the limit is wide: it stops a flood of
    ///     calls, whose bodies would each be read and checked, without holding back real messages.
    /// </remarks>
    public static readonly AttemptLimit PerAddress = new("meta-webhook:address", 600, TimeSpan.FromMinutes(1));

    // Anonymous on purpose: Meta calls it without a session and proves itself by signing the body with the app secret.
    public void Map(IEndpointRouteBuilder app) =>
        app.MapPost("/webhooks/meta", Handle).AllowAnonymous().WithTags("Webhooks").LimitAttemptsByAddress(PerAddress);

    /// <summary>
    ///     Receives the messages people sent to our WhatsApp number and answers each one.
    /// </summary>
    /// <remarks>
    ///     <para>
    ///         A call without a valid signature is refused before its body is read as a message. A message that was
    ///         already received is not answered again, because Meta repeats a delivery it thinks was lost.
    ///     </para>
    ///     <para>
    ///         A message that was received is answered even when Meta hangs up before the answer is ready.
    ///     </para>
    ///     <para>
    ///         Once the signature is valid the answer is always a success, even when a message fails: an error would
    ///         make Meta deliver the whole call again.
    ///     </para>
    /// </remarks>
    private static async Task<IResult> Handle(
        HttpContext http, IOptions<MetaOptions> options, AppDbContext db, IConversation conversation, IChatSender sender, IChatMedia media,
        TimeProvider clock, ILogger<ReceiveMetaWebhook> logger, CancellationToken ct)
    {
        var meta = options.Value;
        if (!meta.CanReceive) return ConversationErrors.WebhookUnavailable.ToProblem(http);

        var body = await ReadAsync(http.Request.Body, ct);
        if (body is null || !MetaSignature.IsValid(meta.AppSecret.Trim(), body, http.Request.Headers[MetaSignature.Header]))
            return ConversationErrors.InvalidSignature.ToProblem(http);

        // From here on the work does not stop when Meta hangs up. Meta gives up waiting after a few seconds and
        // delivers the call again, and by then the message is already marked as received: stopping halfway would
        // leave it marked and never answered.
        ct = CancellationToken.None;

        // Meta accepts a message with a success and only later says, here, that it could not deliver it. Without
        // this the failure is invisible: the sending looked fine. The phone number is not logged.
        foreach (var failure in MetaPayload.Failures(body, meta.PhoneNumberId.Trim()))
            logger.LogError("Meta could not deliver the WhatsApp message {MessageId}: error {Code}, {Title}", failure.MessageId, failure.Code, failure.Title);

        foreach (var message in MetaPayload.Messages(body, meta.PhoneNumberId.Trim()))
        {
            if (message.Id.Length > InboundMessage.IdMaxLength) continue;
            if (await db.Set<InboundMessage>().AnyAsync(m => m.MessageId == message.Id, ct)) continue;
            db.Add(new InboundMessage(message.Id, clock.GetUtcNow()));
            await db.SaveChangesAsync(ct);

            try
            {
                // WhatsApp reports the number with its country code and no plus sign.
                // A file that cannot be downloaded goes on as an empty file, which the conversation refuses like any
                // file it cannot use.
                IReadOnlyList<IncomingFile> files = message.Media is null
                    ? []
                    : [new IncomingFile(message.Media.Name, await media.DownloadAsync(message.Media.Id, ct) ?? [])];
                foreach (var reply in await conversation.HandleAsync("+" + message.From, message.Text, ct, files, message.Unreadable))
                {
                    var accepted = reply.File is null
                        ? await sender.SendAsync(message.From, reply.Text, ct)
                        : await sender.SendFileAsync(message.From, reply.File, reply.Text, ct);
                    if (accepted && reply.Introduction) await conversation.IntroducedAsync("+" + message.From, ct);
                }
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                logger.LogError(e, "A WhatsApp message could not be answered.");
            }
        }

        return Results.Ok();
    }

    /// <summary>
    ///     Reads the body, or returns <see langword="null" /> when it is larger than <see cref="MaxBodyBytes" />.
    /// </summary>
    private static async Task<byte[]?> ReadAsync(Stream body, CancellationToken ct)
    {
        using var buffer = new MemoryStream();
        var chunk = new byte[16 * 1024];
        int read;
        while ((read = await body.ReadAsync(chunk, ct)) > 0)
        {
            if (buffer.Length + read > MaxBodyBytes) return null;
            buffer.Write(chunk, 0, read);
        }

        return buffer.ToArray();
    }
}
