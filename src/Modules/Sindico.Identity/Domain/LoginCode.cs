using System.Security.Cryptography;
using System.Text;

namespace Sindico.Identity.Domain;

public enum LoginCodeOutcome { Accepted, Wrong, Expired, Locked, AlreadyUsed }

/// <summary>
///     Represents a one-time code sent by e-mail to sign in.
/// </summary>
/// <remarks>
///     The code has <see cref="Digits" /> digits, is valid for <see cref="Lifetime" />, can be used once and is
///     locked after <see cref="MaxFailedAttempts" /> wrong attempts. Among the codes created within
///     <see cref="Window" />, an e-mail has at most <see cref="MaxUnusedPerWindow" /> not yet used, so a person who
///     signs in can ask for the next one while someone without the mailbox cannot pile codes up, and at most
///     <see cref="MaxPerWindow" /> of any kind, so the sending is never spent on one address. A locked or expired code
///     that was never used still counts as not used. Only a hash of the code is stored.
/// </remarks>
public sealed class LoginCode
{
    public const int Digits = 6;
    public const int MaxFailedAttempts = 5;
    public static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(10);

    /// <summary>
    ///     The most codes not yet used an e-mail has, among those created within <see cref="Window" />.
    /// </summary>
    public const int MaxUnusedPerWindow = 3;

    /// <summary>
    ///     The most codes, used or not, an e-mail is sent within <see cref="Window" />.
    /// </summary>
    public const int MaxPerWindow = 10;

    /// <summary>
    ///     The rolling period over which the codes sent to an e-mail are counted.
    /// </summary>
    public static readonly TimeSpan Window = TimeSpan.FromHours(1);

    private LoginCode() { }

    private LoginCode(string email, string codeHash, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        Email = email;
        CodeHash = codeHash;
        CreatedAt = now;
        ExpiresAt = now + Lifetime;
    }

    public Guid Id { get; private set; }
    public string Email { get; private set; } = "";
    public string CodeHash { get; private set; } = "";
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset ExpiresAt { get; private set; }
    public DateTimeOffset? ConsumedAt { get; private set; }
    public int FailedAttempts { get; private set; }

    public static LoginCode Issue(string email, string code, DateTimeOffset now)
    {
        var normalized = EmailAddress.Normalize(email);
        return new LoginCode(normalized, Hash(normalized, code), now);
    }

    public static string NewCode() =>
        RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D" + Digits, System.Globalization.CultureInfo.InvariantCulture);

    public LoginCodeOutcome TryConsume(string? code, DateTimeOffset now)
    {
        if (ConsumedAt is not null) return LoginCodeOutcome.AlreadyUsed;
        if (FailedAttempts >= MaxFailedAttempts) return LoginCodeOutcome.Locked;
        if (now >= ExpiresAt) return LoginCodeOutcome.Expired;

        var expected = Convert.FromHexString(CodeHash);
        var given = Convert.FromHexString(Hash(Email, code ?? ""));
        if (!CryptographicOperations.FixedTimeEquals(expected, given))
        {
            FailedAttempts++;
            return LoginCodeOutcome.Wrong;
        }

        ConsumedAt = now;
        return LoginCodeOutcome.Accepted;
    }

    private static string Hash(string email, string code) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(email + "\n" + code.Trim())));
}
