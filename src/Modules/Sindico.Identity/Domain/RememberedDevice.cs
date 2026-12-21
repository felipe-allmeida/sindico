using System.Security.Cryptography;
using System.Text;
using Sindico.Common.Tenancy;

namespace Sindico.Identity.Domain;

/// <summary>
///     Represents a device on which a person chose to stay signed in to one condo.
/// </summary>
/// <remarks>
///     The device holds a renewal token that only buys a new session in the condo where it was given, and only for
///     <see cref="Lifetime" /> after the sign-in, counted by the server clock. Only a hash of the token is stored. The
///     device stops working when it is ended, when the time runs out, when the e-mail of the person is no longer the
///     one that signed in or when the person sets a password after it was remembered.
/// </remarks>
public sealed class RememberedDevice : ITenantOwned
{
    public const int NameMaxLength = 100;
    public static readonly TimeSpan Lifetime = TimeSpan.FromDays(30);

    private RememberedDevice() { }

    private RememberedDevice(Guid condoId, Guid userId, string email, string name, string tokenHash, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        CondoId = condoId;
        UserId = userId;
        Email = email;
        Name = name;
        TokenHash = tokenHash;
        CreatedAt = now;
        LastUsedAt = now;
        ExpiresAt = now + Lifetime;
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public Guid UserId { get; private set; }

    /// <summary>
    ///     Gets the normalized e-mail the person signed in with on this device.
    /// </summary>
    public string Email { get; private set; } = "";

    /// <summary>
    ///     Gets how the site described the device (browser and system), or an empty text.
    /// </summary>
    public string Name { get; private set; } = "";

    public string TokenHash { get; private set; } = "";
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset LastUsedAt { get; private set; }
    public DateTimeOffset ExpiresAt { get; private set; }

    /// <summary>
    ///     Gets the moment the device was ended, or <see langword="null" /> while it is still remembered.
    /// </summary>
    public DateTimeOffset? EndedAt { get; private set; }

    /// <summary>
    ///     Remembers a device of a person in a condo.
    /// </summary>
    /// <param name="condoId">The condo of the session given on the sign-in.</param>
    /// <param name="userId">The person who signed in.</param>
    /// <param name="email">The e-mail the person proved.</param>
    /// <param name="name">How the site describes the device; cut to <see cref="NameMaxLength" /> characters.</param>
    /// <param name="now">The moment of the sign-in, by the server clock.</param>
    /// <returns>The device and the renewal token, which is given to the device once and never stored.</returns>
    public static (RememberedDevice Device, string Token) Remember(
        Guid condoId, Guid userId, string email, string? name, DateTimeOffset now)
    {
        var token = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))
            .TrimEnd('=').Replace('+', '-').Replace('/', '_');
        var n = (name ?? "").Trim();
        if (n.Length > NameMaxLength) n = n[..NameMaxLength];
        return (new RememberedDevice(condoId, userId, EmailAddress.Normalize(email), n, Hash(token), now), token);
    }

    /// <summary>
    ///     Returns the form in which a renewal token is stored and looked up.
    /// </summary>
    /// <param name="token">The renewal token as the device sent it.</param>
    /// <returns>The SHA-256 of the token, in hexadecimal.</returns>
    public static string Hash(string token) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token.Trim())));

    /// <summary>
    ///     Tells whether the device can still renew a session.
    /// </summary>
    /// <param name="now">The current moment, by the server clock.</param>
    /// <returns><see langword="true" /> if the device was not ended and its time has not run out.</returns>
    public bool IsActive(DateTimeOffset now) => EndedAt is null && now < ExpiresAt;

    /// <summary>
    ///     Uses the device to renew the session of the person.
    /// </summary>
    /// <param name="email">The e-mail the person has now.</param>
    /// <param name="passwordSetAt">When the person last set their password, or <see langword="null" /> without one.</param>
    /// <param name="now">The current moment, by the server clock.</param>
    /// <returns><see langword="true" /> if the session may be renewed; otherwise, <see langword="false" />.</returns>
    /// <remarks>
    ///     A device whose person changed e-mail is ended, because it was remembered for the e-mail that signed in. So is
    ///     one remembered before the current password was set: whoever used a stolen password does not stay signed in
    ///     after the person sets a new one.
    ///     Renewing does not extend <see cref="ExpiresAt" />: after <see cref="Lifetime" /> the person proves the
    ///     e-mail again.
    /// </remarks>
    public bool TryRenew(string email, DateTimeOffset? passwordSetAt, DateTimeOffset now)
    {
        if (!IsActive(now)) return false;
        if (EmailAddress.Normalize(email) != Email || CreatedAt < passwordSetAt)
        {
            End(now);
            return false;
        }

        LastUsedAt = now;
        return true;
    }

    /// <summary>
    ///     Ends the device, so it renews no session again.
    /// </summary>
    /// <param name="now">The current moment, by the server clock.</param>
    /// <remarks>
    ///     Ending a device twice keeps the first moment.
    /// </remarks>
    public void End(DateTimeOffset now) => EndedAt ??= now;
}
