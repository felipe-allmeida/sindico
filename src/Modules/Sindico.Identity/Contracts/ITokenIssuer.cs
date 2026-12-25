using System.Security.Claims;
using Sindico.Identity.Domain;

namespace Sindico.Identity.Contracts;

/// <summary>
///     Issues the session tokens of the API.
/// </summary>
public interface ITokenIssuer
{
    /// <summary>
    ///     Issues the token of a person inside one condo.
    /// </summary>
    /// <param name="userId">The identifier of the user.</param>
    /// <param name="condoId">The identifier of the condo of the session.</param>
    /// <param name="role">The role of the user in that condo.</param>
    /// <param name="until">The moment the token expires, or <see langword="null" /> for the configured lifetime.</param>
    /// <param name="signedInAt">
    ///     When the person signed in, or <see langword="null" /> for now; a session that comes from another keeps its time.
    /// </param>
    /// <param name="adminEntry">
    ///     <see langword="true" /> for an administrator of the service who entered the condo, so the audit records
    ///     the administrator and not the role lent to the session.
    /// </param>
    /// <returns>The token and the moment it expires.</returns>
    (string Token, DateTimeOffset ExpiresAt) Issue(
        Guid userId, Guid condoId, Role role, DateTimeOffset? until = null, DateTimeOffset? signedInAt = null, bool adminEntry = false);

    /// <summary>
    ///     Issues the token of an administrator, which belongs to no condo and carries no condo permission.
    /// </summary>
    /// <param name="userId">The identifier of the user.</param>
    /// <param name="email">The e-mail of the administrator, checked against the configured list on every request.</param>
    /// <returns>The token and the moment it expires.</returns>
    (string Token, DateTimeOffset ExpiresAt) IssueAdmin(Guid userId, string email);

    /// <summary>
    ///     Returns when the person of a session signed in.
    /// </summary>
    /// <param name="session">The session of the request.</param>
    /// <returns>
    ///     The time of the sign-in, to the second, which switching condos and entering one as administrator do not
    ///     change; <see cref="DateTimeOffset.MinValue" /> for a token that does not say it.
    /// </returns>
    DateTimeOffset SignedInAt(ClaimsPrincipal session);
}

/// <summary>
///     Names of the claims carried by the session token.
/// </summary>
public static class IdentityClaims
{
    public const string CondoId = "condo_id";
    public const string Role = "role";

    /// <summary>
    ///     Present, with the value <c>true</c>, only in the token of an administrator.
    /// </summary>
    public const string Admin = "admin";

    /// <summary>
    ///     Present, with the value <c>true</c>, only in the condo session of an administrator who entered the condo.
    /// </summary>
    /// <remarks>
    ///     It gives no power: it only tells the audit that the person acting is an administrator of the service.
    /// </remarks>
    public const string AdminEntry = "admin_entry";

    /// <summary>
    ///     When the person signed in, in seconds since 1970.
    /// </summary>
    public const string SignedInAt = "auth_time";

    /// <summary>
    ///     The e-mail of the administrator; absent from the tokens of condo sessions.
    /// </summary>
    public const string Email = "email";
}

/// <summary>
///     Options that control how condos come into the system.
/// </summary>
public sealed class OnboardingOptions
{
    /// <summary>
    ///     Gets or sets a value indicating whether condos can be created through the API.
    /// </summary>
    /// <remarks>
    ///     Enabled only in development; in production, condos are onboarded with assistance.
    /// </remarks>
    public bool OpenRegistration { get; set; }
}

/// <summary>
///     The people who run the service above every condo.
/// </summary>
/// <remarks>
///     Administrators are named in the server configuration, never in the database, so nobody becomes one through
///     the application itself.
/// </remarks>
public sealed class AdminOptions
{
    /// <summary>
    ///     The value of the role reported by the session of an administrator.
    /// </summary>
    public const string RoleName = "Admin";

    /// <summary>
    ///     Gets or sets the e-mails of the administrators.
    /// </summary>
    public string[] Emails { get; set; } = [];

    /// <summary>
    ///     Tells whether the given e-mail belongs to an administrator.
    /// </summary>
    /// <param name="email">The e-mail to check; both it and the list are compared as <see cref="EmailAddress.Normalize" /> stores them.</param>
    /// <returns><see langword="true" /> if the e-mail is in the list; otherwise, <see langword="false" />.</returns>
    public bool Includes(string? email) =>
        !string.IsNullOrWhiteSpace(email)
        && Emails.Any(e => e is not null && EmailAddress.Normalize(e) == EmailAddress.Normalize(email));

    /// <summary>
    ///     Tells whether the stored e-mail of a person makes them an administrator.
    /// </summary>
    /// <param name="stored">The e-mail as the person's row holds it, or as the session token carries it.</param>
    /// <returns>
    ///     <see langword="true" /> if the e-mail is in the list and already in the form <see cref="EmailAddress.Normalize" />
    ///     gives; otherwise, <see langword="false" />.
    /// </returns>
    /// <remarks>
    ///     Rows saved before addresses were folded may hold a lookalike, such as a full-width <c>ａdmin@x.test</c>, that
    ///     folds into a listed address. Such a row proves another mailbox, so it never grants the administrator
    ///     session. Checks that only refuse something to an administrator use <see cref="Includes" />, which folds.
    /// </remarks>
    public bool IncludesStored(string? stored) => stored is not null && stored == EmailAddress.Normalize(stored) && Includes(stored);
}
