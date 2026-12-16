namespace Sindico.Common.Conversation;

/// <summary>
///     Represents something the team did on a request that the person who opened it should hear about.
/// </summary>
/// <param name="UserId">The person who opened the request.</param>
/// <param name="Number">The protocol number of the request.</param>
/// <param name="Answer">The answer of the team, or <see langword="null" /> when the request was resolved.</param>
/// <remarks>
///     Queued in the same save as what the team did, and told outside the site by the conversation module.
/// </remarks>
public sealed record RequestUpdate(Guid CondoId, Guid UserId, long Number, string Subject, string? Answer) : Sindico.Common.Jobs.IJob
{
    public static string Kind => "request-update";
}
