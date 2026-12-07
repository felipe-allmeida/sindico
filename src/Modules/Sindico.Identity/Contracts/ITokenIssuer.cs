using Sindico.Identity.Domain;

namespace Sindico.Identity.Contracts;

public interface ITokenIssuer
{
    (string Token, DateTimeOffset ExpiresAt) Issue(Guid userId, Guid condoId, Role role);
}

public static class IdentityClaims
{
    public const string CondoId = "condo_id";
    public const string Role = "role";
}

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
