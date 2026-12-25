namespace Sindico.Common.Conversation;

/// <summary>
///     Represents a notice waiting to be sent to the people of its condo outside the site.
/// </summary>
/// <remarks>
///     <para>
///         Queued by the building module in the same save as the notice and sent by the conversation module, so
///         publishing a notice never waits for the channel.
///     </para>
///     <para>
///         A scheduled notice is queued not to run before its time. When the team changes the time, a new job is
///         queued and the earlier one, which carries the old time, sends nothing.
///     </para>
/// </remarks>
/// <param name="NoticeId">The notice.</param>
/// <param name="ScheduledFor">The time the notice had when the job was queued, or <see langword="null" /> for one sent as soon as it was written.</param>
public sealed record NoticeAnnouncement(Guid NoticeId, DateTimeOffset? ScheduledFor = null) : Sindico.Common.Jobs.IJob
{
    public static string Kind => "notice-announcement";
}

/// <summary>
///     Represents how the sending of one notice went.
/// </summary>
/// <param name="Sent">People who received the notice right away.</param>
/// <param name="Waiting">People who receive it when they next write, because the channel only allows a free message to someone who wrote in the last day.</param>
/// <param name="Failed">People the channel refused.</param>
/// <param name="NoPhone">People of the condo without a registered phone.</param>
public sealed record AnnouncementLine(int Sent, int Waiting, int Failed, int NoPhone);

/// <summary>
///     Represents who a notice sent now would go to, counted before it is sent.
/// </summary>
/// <param name="ByPhone">People the notice goes to on WhatsApp.</param>
/// <param name="NoPhone">People of the condo without a registered phone.</param>
public sealed record AnnouncementReach(int ByPhone, int NoPhone);

/// <summary>
///     Reads how the sending of notices went, for the condo of the current request.
/// </summary>
public interface IAnnouncementLog
{
    /// <summary>
    ///     Returns who a notice sent now would go to.
    /// </summary>
    /// <remarks>
    ///     Counted by the same rule as the sending, so the numbers shown before match the ones shown after, unless
    ///     the people of the condo change in between.
    /// </remarks>
    Task<AnnouncementReach> ReachAsync(CancellationToken ct);

    /// <summary>
    ///     Returns the outcome by notice. A notice whose sending has not finished is left out.
    /// </summary>
    Task<IReadOnlyDictionary<Guid, AnnouncementLine>> ForAsync(IReadOnlyCollection<Guid> noticeIds, CancellationToken ct);
}
