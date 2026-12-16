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

    public static string Hash(string password) => Hasher.HashPassword(null!, password);

    public static bool Verify(string hash, string password) =>
        Hasher.VerifyHashedPassword(null!, hash, password) is PasswordVerificationResult.Success
            or PasswordVerificationResult.SuccessRehashNeeded;
}
