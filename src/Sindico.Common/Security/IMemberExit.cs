using System.Security.Claims;
using Sindico.Common.Results;

namespace Sindico.Common.Security;

/// <summary>
///     Takes a person out of the condo of the current request on behalf of another module.
/// </summary>
/// <remarks>
///     Declared here and implemented by the identity module, which owns the memberships, so that the units module
///     ends the access of a person who left their only unit without referencing it. It is the same departure as the
///     one of the people screen: the same rules on who may remove whom, and every <see cref="IMembershipObserver" />
///     is told before it is saved.
/// </remarks>
public interface IMemberExit
{
    /// <summary>
    ///     Removes the membership of a person and saves, together with everything else pending in the request.
    /// </summary>
    /// <param name="session">The session of who acts.</param>
    /// <param name="userId">The person who leaves.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>The error that kept the person in, or <see langword="null" /> when they left.</returns>
    Task<Error?> RemoveAsync(ClaimsPrincipal session, Guid userId, CancellationToken ct);
}

/// <summary>
///     Counts the bookings a person still has ahead in the condo of the current request.
/// </summary>
/// <remarks>
///     Declared here and implemented by the building module, which owns the bookings. The units module uses it to
///     say, before a person leaves, how many bookings would be cancelled.
/// </remarks>
public interface IUpcomingBookings
{
    /// <summary>
    ///     Returns how many open bookings of a person are for today or later.
    /// </summary>
    /// <param name="userId">The person.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    Task<int> CountAsync(Guid userId, CancellationToken ct);
}
