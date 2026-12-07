namespace Sindico.Common.Security;

/// <summary>
///     Answers whether a user belongs to the condo of the current request.
/// </summary>
/// <remarks>
///     Declared here and implemented by the identity module, so that other modules can check a user identifier
///     without referencing it.
/// </remarks>
public interface IMemberDirectory
{
    Task<bool> IsMemberAsync(Guid userId, CancellationToken ct);
}
