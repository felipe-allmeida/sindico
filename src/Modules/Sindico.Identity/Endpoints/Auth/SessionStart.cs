using Sindico.Common.Endpoints;
using Sindico.Identity.Contracts;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace Sindico.Identity.Endpoints.Auth;

/// <summary>
///     Represents the session given to a person who proved who they are.
/// </summary>
/// <param name="CondoId">The condo of the session, or <see langword="null" /> for an administrator.</param>
public sealed record SessionResponse(string Token, DateTimeOffset ExpiresAt, Guid? CondoId, string Role);

/// <summary>
///     Represents a condo a person belongs to, with their role in it.
/// </summary>
public sealed record CondoOfPerson(Guid Id, string Name, string Role);

/// <summary>
///     Starts the session of a person whose e-mail was already proven, by a code, Google, Apple, Facebook, a password or
///     the link to create or change the password sent to that e-mail (an access link).
/// </summary>
internal static class SessionStart
{
    /// <summary>
    ///     Returns the session of the person in the condo asked for, or in the only one they belong to.
    /// </summary>
    /// <remarks>
    ///     An administrator who did not ask for a condo gets the session that belongs to none, unless
    ///     <paramref name="allowAdmin" /> is off: then the administrator is treated like any member. The condo filter is
    ///     switched off in this class, and only here, because there is no session yet and this is where the condo of the
    ///     person is found out.
    ///     A person of several condos who did not ask for one gets no session yet: the answer lists the condos to
    ///     choose from.
    ///     The stored e-mail of the person decides whether they are an administrator and goes into the token, never
    ///     the e-mail typed: the database compares addresses without minding width or case, so a typed address can
    ///     find a row stored in another form. That stored e-mail must also be in its folded form already (see
    ///     <see cref="AdminOptions.IncludesStored" />), so an old row holding a lookalike of an administrator never
    ///     gets the administrator session.
    /// </remarks>
    /// <param name="user">The person, whose stored e-mail decides whether they are an administrator.</param>
    /// <param name="allowAdmin">Whether an administrator e-mail may get the session that belongs to no condo.</param>
    /// <returns>The response, and whether the person still has to choose a condo with the same proof.</returns>
    public static async Task<(IResult Response, bool MustChoose)> ForAsync(
        User user, Guid? condoId, AppDbContext db, ITokenIssuer tokens, AdminOptions admins, HttpContext http,
        CancellationToken ct, bool allowAdmin = true)
    {
        if (allowAdmin && condoId is null && admins.IncludesStored(user.Email))
        {
            var admin = tokens.IssueAdmin(user.Id, user.Email);
            return (Results.Ok(new SessionResponse(admin.Token, admin.ExpiresAt, null, AdminOptions.RoleName)), false);
        }

        var condos = await CondosOfAsync(user.Id, db, ct);
        if (condoId is null && condos.Count > 1)
            return (IdentityErrors.CondoRequired.ToProblem(http, ("condos", condos)), true);

        var condo = condoId is null ? condos.SingleOrDefault() : condos.FirstOrDefault(c => c.Id == condoId);
        if (condo is null) return (IdentityErrors.NoCondo.ToProblem(http), false);

        var (token, expiresAt) = tokens.Issue(user.Id, condo.Id, Enum.Parse<Role>(condo.Role));
        return (Results.Ok(new SessionResponse(token, expiresAt, condo.Id, condo.Role)), false);
    }

    /// <summary>
    ///     Returns every condo the person belongs to, by name.
    /// </summary>
    /// <remarks>
    ///     The condo filter is switched off because the answer goes beyond the condo of the session. It only ever
    ///     reads the memberships of the given person, who must be the one asking.
    /// </remarks>
    public static async Task<IReadOnlyList<CondoOfPerson>> CondosOfAsync(Guid userId, AppDbContext db, CancellationToken ct) =>
        [.. (await (
            from m in db.Set<Membership>().IgnoreQueryFilters()
            join c in db.Set<Condo>() on m.CondoId equals c.Id
            where m.UserId == userId
            orderby c.Name, c.Id
            select new { c.Id, c.Name, m.Role }).ToListAsync(ct)).Select(c => new CondoOfPerson(c.Id, c.Name, c.Role.ToString()))];

    /// <summary>
    ///     Tells whether a person belongs to at least one condo.
    /// </summary>
    /// <remarks>
    ///     The condo filter is switched off because no condo is chosen yet. The answer is not returned in the response:
    ///     it only decides whether the link to create the password is sent to the person's own e-mail.
    /// </remarks>
    public static Task<bool> IsOfAnyCondoAsync(Guid userId, AppDbContext db, CancellationToken ct) =>
        db.Set<Membership>().IgnoreQueryFilters().AnyAsync(m => m.UserId == userId, ct);
}
