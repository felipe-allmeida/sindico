namespace Sindico.Conversation.Domain;

/// <summary>
///     Represents how the sending of one notice to the people of a condo went.
/// </summary>
/// <remarks>
///     It holds only counts. Who received what is not kept.
/// </remarks>
public sealed class Announcement : Sindico.Common.Tenancy.ITenantOwned
{
    private Announcement() { }

    public Announcement(Guid noticeId, int sent, int waiting, int failed, int noPhone, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        (NoticeId, Sent, Waiting, Failed, NoPhone, FinishedAt) = (noticeId, sent, waiting, failed, noPhone, now);
        Missed = failed + noPhone;
    }

    /// <summary>
    ///     Records how the e-mail of the notice went and how many people got the notice by no way at all.
    /// </summary>
    public void Emailed(int sent, int failed, int missed) => (EmailSent, EmailFailed, Missed) = (sent, failed, missed);

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid NoticeId { get; private set; }
    public int Sent { get; private set; }
    public int Waiting { get; private set; }
    public int Failed { get; private set; }
    public int NoPhone { get; private set; }

    /// <summary>
    ///     Gets how many people the notice was sent to by e-mail.
    /// </summary>
    public int EmailSent { get; private set; }

    /// <summary>
    ///     Gets how many people the e-mail could not be sent to.
    /// </summary>
    public int EmailFailed { get; private set; }

    /// <summary>
    ///     Gets how many people got the notice neither on WhatsApp nor by e-mail.
    /// </summary>
    public int Missed { get; private set; }

    public DateTimeOffset FinishedAt { get; private set; }
}

/// <summary>
///     Represents how the sending of a notice to one phone ended.
/// </summary>
public enum NoticeOutcome
{
    /// <summary>
    ///     The sending started and did not finish, because the server stopped. It is not tried again.
    /// </summary>
    Sending,

    /// <summary>
    ///     The notice reached the conversation of the person.
    /// </summary>
    Sent,

    /// <summary>
    ///     The notice waits for the person's next message, with the template sent when there is one.
    /// </summary>
    Waiting,

    /// <summary>
    ///     The channel refused both the notice and the template.
    /// </summary>
    Failed,
}

/// <summary>
///     Represents one phone a notice is being sent to, while the sending lasts.
/// </summary>
/// <remarks>
///     It is saved before anything leaves for that phone, so a sending taken again after a stop skips it and never
///     sends the notice twice. The rows of a notice are deleted when its <see cref="Announcement" /> is written, so
///     once the sending ends only the counts remain.
/// </remarks>
public sealed class NoticeDelivery : Sindico.Common.Tenancy.ITenantOwned
{
    private NoticeDelivery() { }

    public NoticeDelivery(Guid noticeId, string phoneKey, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        (NoticeId, PhoneKey, StartedAt) = (noticeId, phoneKey, now);
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid NoticeId { get; private set; }
    public string PhoneKey { get; private set; } = "";
    public NoticeOutcome Outcome { get; private set; }
    public DateTimeOffset StartedAt { get; private set; }

    public void Finish(NoticeOutcome outcome) => Outcome = outcome;
}
