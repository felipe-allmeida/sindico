using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Infrastructure;

/// <summary>
///     Answers whether the account of a person also belongs to a condo other than the one of the request.
/// </summary>
/// <remarks>
///     The e-mail is the key to the account in every condo of the person, so whoever chooses it can sign in as that
///     person everywhere. The manager of one condo therefore never changes the e-mail of a person who is also in
///     another. To know that, the condo filter is switched off here, and only here outside the start of a session or
///     a conversation and the counts of the administrator. The answer is a yes or a no: which condo, its name or its
///     identifier never leave this class.
/// </remarks>
public sealed class SharedAccounts(AppDbContext db)
{
    /// <summary>
    ///     Returns whether the person has a membership in a condo other than <paramref name="condoId" />.
    /// </summary>
    /// <param name="userId">The person.</param>
    /// <param name="condoId">The condo of the request.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns><see langword="true" /> when the person also belongs to another condo.</returns>
    public Task<bool> InAnotherCondoAsync(Guid userId, Guid condoId, CancellationToken ct) =>
        db.Set<Membership>().IgnoreQueryFilters().AnyAsync(m => m.UserId == userId && m.CondoId != condoId, ct);
}
