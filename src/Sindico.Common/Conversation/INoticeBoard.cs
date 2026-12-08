namespace Sindico.Common.Conversation;

/// <summary>
///     Represents a published notice.
/// </summary>
public sealed record NoticeLine(string Title, string Body, DateTimeOffset PublishedAt);

/// <summary>
///     Reads the notices of the condo of the current request, for channels other than the site.
/// </summary>
/// <remarks>
///     Declared here and implemented by the building module. Withdrawn notices are left out.
/// </remarks>
public interface INoticeBoard
{
    Task<IReadOnlyList<NoticeLine>> LatestAsync(int take, CancellationToken ct);
}
