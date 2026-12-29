namespace Sindico.Conversation.Domain;

/// <summary>
///     Represents a file a person sent before the request it belongs to was open.
/// </summary>
/// <remarks>
///     The bytes are already in the file store, under the identifier of the draft. When the request is opened the
///     file joins it under the same identifier and this row is removed.
/// </remarks>
public sealed class DraftFile : Sindico.Common.Tenancy.ITenantOwned
{
    /// <summary>
    ///     How long an expired draft is kept before it is deleted, past any conversation still finishing with it.
    /// </summary>
    public static readonly TimeSpan Grace = TimeSpan.FromDays(1);

    private DraftFile() { }

    /// <summary>
    ///     Returns the moment before which a draft is abandoned: it waited longer than <see cref="ChatSession.IdleLimit" />
    ///     and the <see cref="Grace" /> after it.
    /// </summary>
    public static DateTimeOffset AbandonedBefore(DateTimeOffset now) => now - ChatSession.IdleLimit - Grace;

    /// <summary>
    ///     Determines whether a draft still waits for its request.
    /// </summary>
    public bool IsWaiting(DateTimeOffset now) => At >= now - ChatSession.IdleLimit;

    public DraftFile(Guid id, string phoneKey, string fileName, string contentType, long size, DateTimeOffset now)
    {
        (Id, PhoneKey, FileName, ContentType, Size, At) = (id, phoneKey, fileName, contentType, size, now);
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public string PhoneKey { get; private set; } = "";
    public string FileName { get; private set; } = "";
    public string ContentType { get; private set; } = "";
    public long Size { get; private set; }
    public DateTimeOffset At { get; private set; }
}
