namespace Sindico.Conversation.Domain;

/// <summary>
///     Represents what the team did on a request that the person has not been told yet, told when they next write.
/// </summary>
/// <remarks>
///     It carries the text to send, and it is deleted as soon as it is delivered.
/// </remarks>
public sealed class PendingUpdate : Sindico.Common.Tenancy.ITenantOwned
{
    public const int TextMaxLength = 2000;

    private PendingUpdate() { }

    public PendingUpdate(string phoneKey, string text, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        (PhoneKey, Text, CreatedAt) = (phoneKey, text.Length <= TextMaxLength ? text : text[..TextMaxLength], now);
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public string PhoneKey { get; private set; } = "";
    public string Text { get; private set; } = "";
    public DateTimeOffset CreatedAt { get; private set; }
}

/// <summary>
///     Represents a notice a person has not received yet, delivered when they next write.
/// </summary>
/// <remarks>
///     The channel only accepts a free message to someone who wrote in the last day, so a notice for anyone else
///     waits here. It holds no text: the notice is read again when it is delivered, and a withdrawn one is dropped.
/// </remarks>
public sealed class PendingNotice : Sindico.Common.Tenancy.ITenantOwned
{
    private PendingNotice() { }

    public PendingNotice(string phoneKey, Guid noticeId, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        (PhoneKey, NoticeId, CreatedAt) = (phoneKey, noticeId, now);
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public string PhoneKey { get; private set; } = "";
    public Guid NoticeId { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
}

/// <summary>
///     Represents a poll a person has not been told of yet, told when they next write.
/// </summary>
/// <remarks>
///     It holds no text: the poll is read again when the person writes, and one that closed, that they can no longer
///     vote in or that they already answered is dropped.
/// </remarks>
public sealed class PendingPoll : Sindico.Common.Tenancy.ITenantOwned
{
    private PendingPoll() { }

    public PendingPoll(string phoneKey, Guid pollId, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        (PhoneKey, PollId, CreatedAt) = (phoneKey, pollId, now);
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public string PhoneKey { get; private set; } = "";
    public Guid PollId { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
}
