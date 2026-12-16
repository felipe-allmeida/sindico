using Sindico.Common.Audit;
using Sindico.Common.Results;

namespace Sindico.Identity.Domain;

/// <summary>
///     Checks that a password has an acceptable length.
/// </summary>
/// <remarks>
///     The password takes from <see cref="MinLength" /> to <see cref="MaxLength" /> characters. Spaces count and are
///     kept as typed.
/// </remarks>
public static class PasswordRules
{
    public const int MinLength = 8;
    public const int MaxLength = 128;

    /// <summary>
    ///     Checks the length of a password.
    /// </summary>
    /// <param name="password">The password as typed.</param>
    /// <returns>The error when the password is too short or too long; otherwise <see langword="null" />.</returns>
    public static Error? Check(string? password)
    {
        var length = password?.Length ?? 0;
        if (length < MinLength) return IdentityErrors.PasswordTooShort;
        if (length > MaxLength) return IdentityErrors.PasswordTooLong;
        return null;
    }
}

/// <summary>
///     Represents the password a person signs in with, the same in every condo of the person.
/// </summary>
/// <remarks>
///     A person has at most one. Only a hash of the password is stored, and it never reaches the change log.
/// </remarks>
public sealed class PasswordCredential : ISharedChangeTracked
{
    private PasswordCredential() { }

    public PasswordCredential(Guid userId, string hash, DateTimeOffset now)
    {
        Id = Guid.CreateVersion7();
        UserId = userId;
        Hash = hash;
        SetAt = now;
    }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    [Sensitive] public string Hash { get; private set; } = "";
    public DateTimeOffset SetAt { get; private set; }

    /// <summary>
    ///     Replaces the password by a new one.
    /// </summary>
    /// <param name="hash">The hash of the new password.</param>
    /// <param name="now">The time of the change.</param>
    public void Replace(string hash, DateTimeOffset now)
    {
        Hash = hash;
        SetAt = now;
    }
}
