using System.Buffers.Text;
using System.Linq.Expressions;
using System.Security.Cryptography;
using System.Text;
using Sindico.Common.Audit;

namespace Sindico.Identity.Domain;

/// <summary>
///     Represents a link sent to the person's own e-mail, where the person creates or replaces their password.
/// </summary>
/// <remarks>
///     A link is valid for <see cref="Lifetime" /> and can be used once; a new link for the same person revokes the
///     older ones. A person is sent at most <see cref="MaxPerWindow" /> links within <see cref="Window" />, revoked ones
///     included. The token is 32 random bytes in base64url and only its SHA-256 is stored. The link belongs to the
///     person, not to a condo, and is not filtered by condo, because it is opened before there is a session.
/// </remarks>
public sealed class AccessLink : ISharedChangeTracked
{
    public static readonly TimeSpan Lifetime = TimeSpan.FromHours(1);

    /// <summary>
    ///     The most links a person is sent within <see cref="Window" />.
    /// </summary>
    public const int MaxPerWindow = 3;

    /// <summary>
    ///     The rolling period over which the links sent to a person are counted.
    /// </summary>
    public static readonly TimeSpan Window = TimeSpan.FromHours(1);

    private AccessLink() { }

    private AccessLink(Guid userId, string tokenHash, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        UserId = userId;
        TokenHash = tokenHash;
        CreatedAt = now;
        ExpiresAt = now + Lifetime;
    }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    [Sensitive] public string TokenHash { get; private set; } = "";
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset ExpiresAt { get; private set; }
    public DateTimeOffset? UsedAt { get; private set; }
    public DateTimeOffset? RevokedAt { get; private set; }

    /// <summary>
    ///     Creates a link for a person, with a new random token.
    /// </summary>
    /// <param name="userId">The person the link is for.</param>
    /// <param name="now">The time of issue.</param>
    /// <returns>The link, and the token that goes in the address sent to the person.</returns>
    public static (AccessLink Link, string Token) Issue(Guid userId, DateTimeOffset now)
    {
        var token = Base64Url.EncodeToString(RandomNumberGenerator.GetBytes(32));
        return (new AccessLink(userId, HashOf(token), now), token);
    }

    /// <summary>
    ///     Returns the SHA-256 of a token, in hexadecimal, as stored in <see cref="TokenHash" />.
    /// </summary>
    /// <param name="token">The token as received.</param>
    public static string HashOf(string token) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));

    /// <summary>
    ///     Returns the rule a link can still be used by at a given time, as a condition the database can run.
    /// </summary>
    /// <remarks>
    ///     A link can be used until it was used, revoked or reached <see cref="ExpiresAt" />. The endpoints spend and
    ///     revoke links with conditional updates filtered by this same rule, and <see cref="IsUsable" /> runs it in
    ///     memory, so the check before a use and the update that spends the link never disagree.
    /// </remarks>
    /// <param name="now">The time to check.</param>
    public static Expression<Func<AccessLink, bool>> UsableAt(DateTimeOffset now) =>
        link => link.UsedAt == null && link.RevokedAt == null && now < link.ExpiresAt;

    /// <summary>
    ///     Revokes the link, so it can no longer be used.
    /// </summary>
    /// <param name="now">The time of the change.</param>
    public void Revoke(DateTimeOffset now) => RevokedAt ??= now;

    /// <summary>
    ///     Tells whether the link can still be used at a given time.
    /// </summary>
    /// <remarks>
    ///     Runs <see cref="UsableAt" />, the rule the endpoints apply in SQL when they spend or revoke a link.
    /// </remarks>
    /// <param name="now">The time to check.</param>
    /// <returns><see langword="false" /> once the link was used, revoked or reached <see cref="ExpiresAt" />.</returns>
    public bool IsUsable(DateTimeOffset now) => UsableAt(now).Compile()(this);
}
