using System.Security.Claims;
using Sindico.Common.Results;
using Sindico.Common.Security;

namespace Sindico.Identity.Infrastructure;

/// <summary>
///     Takes a person out of the condo for another module, through the same desk as the people screen.
/// </summary>
public sealed class MemberExit(MemberDesk desk) : IMemberExit
{
    public Task<Error?> RemoveAsync(ClaimsPrincipal session, Guid userId, CancellationToken ct) =>
        desk.RemoveAsync(Actor.Of(session), userId, ct);
}
