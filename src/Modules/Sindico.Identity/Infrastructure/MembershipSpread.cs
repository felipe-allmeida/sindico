using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Infrastructure;

/// <summary>
///     Tells which people of a condo also belong to another condo.
/// </summary>
/// <remarks>
///     The condo filter is switched off in this class, and only here outside the sign-in, because the team of a condo
///     must not hand an access link to a person who also belongs to another condo: the password would open that other
///     condo too. The answer says only whether the person belongs elsewhere, never which condos or how many.
/// </remarks>
internal static class MembershipSpread
{
    /// <summary>
    ///     Returns the people, among the given ones, who belong to a condo other than the given one.
    /// </summary>
    /// <param name="userIds">The people to check.</param>
    /// <param name="condoId">The condo of the session.</param>
    /// <param name="db">The database.</param>
    /// <param name="ct">The token to cancel the operation.</param>
    /// <returns>The ids of the people who also belong to another condo.</returns>
    public static async Task<IReadOnlySet<Guid>> InOtherCondosAsync(
        IReadOnlyCollection<Guid> userIds, Guid condoId, AppDbContext db, CancellationToken ct) =>
        (await db.Set<Membership>().IgnoreQueryFilters()
            .Where(m => userIds.Contains(m.UserId) && m.CondoId != condoId)
            .Select(m => m.UserId)
            .Distinct()
            .ToListAsync(ct)).ToHashSet();
}
