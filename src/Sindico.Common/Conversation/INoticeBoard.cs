namespace Sindico.Common.Conversation;

/// <summary>
///     Represents a published notice and its files.
/// </summary>
public sealed record NoticeLine(Guid Id, string Title, string Body, DateTimeOffset PublishedAt, IReadOnlyList<ChatFile> Files);

/// <summary>
///     Reads the notices of the condo of the current request, for channels other than the site.
/// </summary>
/// <remarks>
///     Declared here and implemented by the building module. Withdrawn notices and the ones that have not gone out
///     yet are left out.
/// </remarks>
public interface INoticeBoard
{
    Task<IReadOnlyList<NoticeLine>> LatestAsync(int take, CancellationToken ct);

    /// <summary>
    ///     Returns the notices with these identifiers that were not withdrawn, oldest first.
    /// </summary>
    Task<IReadOnlyList<NoticeLine>> ByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct);

    /// <summary>
    ///     Marks a notice as going out and returns it, for the job that sends it.
    /// </summary>
    /// <param name="noticeId">The notice.</param>
    /// <param name="scheduledFor">The time of the notice that the job carries.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>
    ///     The notice, or <see langword="null" /> when the job has nothing to send: the notice was cancelled or
    ///     withdrawn, or its time is no longer the one the job carries.
    /// </returns>
    Task<NoticeLine?> TakeAsync(Guid noticeId, DateTimeOffset? scheduledFor, CancellationToken ct);
}
