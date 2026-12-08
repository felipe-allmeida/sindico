namespace Sindico.Common.Conversation;

/// <summary>
///     Represents a published notice and its files.
/// </summary>
public sealed record NoticeLine(Guid Id, string Title, string Body, DateTimeOffset PublishedAt, IReadOnlyList<ChatFile> Files);

/// <summary>
///     Reads the notices of the condo of the current request, for channels other than the site.
/// </summary>
/// <remarks>
///     Declared here and implemented by the building module. Withdrawn notices are left out.
/// </remarks>
public interface INoticeBoard
{
    Task<IReadOnlyList<NoticeLine>> LatestAsync(int take, CancellationToken ct);

    /// <summary>
    ///     Returns the notices with these identifiers that were not withdrawn, oldest first.
    /// </summary>
    Task<IReadOnlyList<NoticeLine>> ByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct);
}
