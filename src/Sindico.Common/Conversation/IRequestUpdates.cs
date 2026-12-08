namespace Sindico.Common.Conversation;

/// <summary>
///     Represents something the team did on a request that the person who opened it should hear about.
/// </summary>
/// <param name="UserId">The person who opened the request.</param>
/// <param name="Number">The protocol number of the request.</param>
/// <param name="Answer">The answer of the team, or <see langword="null" /> when the request was resolved.</param>
public sealed record RequestUpdate(Guid CondoId, Guid UserId, long Number, string Subject, string? Answer);

/// <summary>
///     Tells the person who opened a request, outside the site, what the team did on it.
/// </summary>
/// <remarks>
///     Declared here and implemented by the conversation module. Telling is best effort and happens in the
///     background: the request is already saved when this is called.
/// </remarks>
public interface IRequestUpdates
{
    void Tell(RequestUpdate update);
}
