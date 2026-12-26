using Sindico.Common.Results;

namespace Sindico.Common.Conversation;

/// <summary>
///     Represents a request that was just opened.
/// </summary>
/// <param name="Number">The protocol number the person can quote to the team.</param>
public sealed record OpenedRequest(Guid Id, long Number, DateTimeOffset ResponseDueAt);

/// <summary>
///     Represents one request in a short list shown to the person who opened it.
/// </summary>
/// <param name="Status">The name of the status: <c>Open</c>, <c>Answered</c> or <c>Resolved</c>.</param>
public sealed record RequestLine(Guid Id, string Subject, string Status, DateTimeOffset OpenedAt);

/// <summary>
///     Represents a file already saved in the file store, under its identifier, that is about to join a request.
/// </summary>
public sealed record StoredFile(Guid Id, string Name, string ContentType, long Size);

/// <summary>
///     Opens, lists and adds to requests on behalf of a person, for channels other than the site.
/// </summary>
/// <remarks>
///     Declared here and implemented by the tickets module, with the same rules as its endpoints: the deadline
///     comes from the contract and the server clock, and a person only reaches their own requests.
/// </remarks>
public interface IRequestDesk
{
    /// <summary>
    ///     Gets the names of the categories a request can have.
    /// </summary>
    IReadOnlyList<string> Categories { get; }

    /// <summary>
    ///     Opens a request of the person with its first message.
    /// </summary>
    /// <param name="urgent">
    ///     Whether the request reports something that cannot wait. An urgent request alerts the team of the condo
    ///     right away.
    /// </param>
    Task<Result<OpenedRequest>> OpenAsync(Guid userId, string? subject, string? category, string? body, bool urgent, CancellationToken ct);

    Task<IReadOnlyList<RequestLine>> OpenedByAsync(Guid userId, int take, CancellationToken ct);

    /// <summary>
    ///     Adds a message of the person to one of their own requests, which reopens a resolved one.
    /// </summary>
    /// <returns>The subject of the request, or the error.</returns>
    Task<Result<string>> AddMessageAsync(Guid userId, Guid requestId, string? body, CancellationToken ct);

    /// <summary>
    ///     Keeps, in one of the requests of the person, what the assistant told them about it.
    /// </summary>
    /// <param name="said">The words of the assistant.</param>
    /// <remarks>
    ///     It is not an answer of the team: the deadline keeps running and the status of the request stays. Nothing is
    ///     kept when the request is not of the person or there is nothing said.
    /// </remarks>
    Task NoteAsync(Guid userId, Guid requestId, string? said, CancellationToken ct);

    /// <summary>
    ///     Joins stored files to one of the requests of the person.
    /// </summary>
    /// <returns>The subject of the request, or the error.</returns>
    Task<Result<string>> AttachAsync(Guid userId, Guid requestId, IReadOnlyList<StoredFile> files, CancellationToken ct);

    /// <summary>
    ///     Returns the protocol number of each of the given requests that exists in the condo of the current request.
    /// </summary>
    /// <param name="requestIds">The requests, taken from records of the condo and never from the address.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>The number of each request found.</returns>
    Task<IReadOnlyDictionary<Guid, long>> NumbersAsync(IReadOnlyCollection<Guid> requestIds, CancellationToken ct);
}
