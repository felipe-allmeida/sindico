namespace Sindico.Common.Conversation;

/// <summary>
///     Represents a poll that just opened, waiting to be told outside the site to the people who can vote in it.
/// </summary>
/// <remarks>
///     Queued by the building module in the same save as the poll and sent by the conversation module, so opening a
///     poll never waits for the channel.
/// </remarks>
/// <param name="PollId">The poll.</param>
public sealed record PollAnnouncement(Guid PollId) : Sindico.Common.Jobs.IJob
{
    public static string Kind => "poll-announcement";
}
