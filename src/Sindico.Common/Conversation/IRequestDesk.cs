using Sindico.Common.Results;

namespace Sindico.Common.Conversation;

/// <summary>
///     Represents a request that was just opened.
/// </summary>
public sealed record OpenedRequest(Guid Id, DateTimeOffset ResponseDueAt);

/// <summary>
///     Represents one request in a short list shown to the person who opened it.
/// </summary>
/// <param name="Status">The name of the status: <c>Open</c>, <c>Answered</c> or <c>Resolved</c>.</param>
public sealed record RequestLine(string Subject, string Status, DateTimeOffset OpenedAt);

/// <summary>
///     Opens and lists requests on behalf of a person, for channels other than the site.
/// </summary>
/// <remarks>
///     Declared here and implemented by the tickets module, with the same rules as its endpoints: the deadline
///     comes from the contract and the server clock, and a person only lists their own requests.
/// </remarks>
public interface IRequestDesk
{
    /// <summary>
    ///     Gets the names of the categories a request can have.
    /// </summary>
    IReadOnlyList<string> Categories { get; }

    Task<Result<OpenedRequest>> OpenAsync(Guid userId, string? subject, string? category, string? body, CancellationToken ct);

    Task<IReadOnlyList<RequestLine>> OpenedByAsync(Guid userId, int take, CancellationToken ct);
}
