using Microsoft.AspNetCore.Identity;

namespace Sindico.Identity.Infrastructure;

/// <summary>
///     Hashes passwords and checks them against a hash.
/// </summary>
/// <remarks>
///     Uses the ASP.NET Core password hasher: a salted, slow hash, so two hashes of one password differ.
/// </remarks>
internal static class Passwords
{
    private static readonly PasswordHasher<object> Hasher = new();
    private static readonly Lazy<string> Dummy = new(() => Hasher.HashPassword(null!, Guid.NewGuid().ToString("N")));

    public static string Hash(string password) => Hasher.HashPassword(null!, password);

    public static bool Verify(string hash, string password) =>
        Hasher.VerifyHashedPassword(null!, hash, password) is PasswordVerificationResult.Success
            or PasswordVerificationResult.SuccessRehashNeeded;

    /// <summary>
    ///     Spends the time of a check against a hash nobody knows the password of, and says the password is wrong.
    /// </summary>
    /// <remarks>
    ///     Used when there is no hash to check, so an unknown e-mail takes as long to answer as a known one.
    /// </remarks>
    /// <param name="password">The password as typed.</param>
    /// <returns>Always <see langword="false" />.</returns>
    public static bool VerifyNothing(string password)
    {
        Verify(Dummy.Value, password);
        return false;
    }
}
