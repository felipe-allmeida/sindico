namespace Sindico.Common.Conversation;

/// <summary>
///     Sends a published notice to the people of the condo outside the site.
/// </summary>
/// <remarks>
///     Declared here and implemented by the conversation module. The sending happens after the call returns, so
///     publishing a notice never waits for the channel.
/// </remarks>
public interface INoticeAnnouncer
{
    void Announce(Guid condoId, Guid noticeId);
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
///     Reads how the sending of notices went, for the condo of the current request.
/// </summary>
public interface IAnnouncementLog
{
    /// <summary>
    ///     Returns the outcome by notice. A notice whose sending has not finished is left out.
    /// </summary>
    Task<IReadOnlyDictionary<Guid, AnnouncementLine>> ForAsync(IReadOnlyCollection<Guid> noticeIds, CancellationToken ct);
}
