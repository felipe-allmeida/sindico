using Sindico.Identity.Contracts;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;

namespace Sindico.Identity.Infrastructure;

/// <summary>
///     Checks an Apple ID token against the keys Apple publishes: signature, issuer, that it was issued to the
///     Services ID of this application, and expiry.
/// </summary>
/// <remarks>
///     The keys are fetched from Apple's OpenID configuration and cached by the configuration manager. The expiry
///     is checked by the token handler with its own clock, not through <see cref="TimeProvider" />.
/// </remarks>
public sealed class AppleTokenValidator(IOptions<AppleOptions> options, ILogger<AppleTokenValidator> logger) : IAppleTokenValidator
{
    private const string Issuer = "https://appleid.apple.com";

    private readonly string _clientId = options.Value.ClientId.Trim();

    private readonly ConfigurationManager<OpenIdConnectConfiguration> _configuration = new(
        Issuer + "/.well-known/openid-configuration", new OpenIdConnectConfigurationRetriever());

    private readonly JsonWebTokenHandler _handler = new();

    public bool IsConfigured => _clientId.Length > 0;

    public async Task<AppleIdentity?> ValidateAsync(string idToken, CancellationToken ct)
    {
        if (!IsConfigured) return null;
        try
        {
            var configuration = await _configuration.GetConfigurationAsync(ct);
            var result = await _handler.ValidateTokenAsync(idToken, new TokenValidationParameters
            {
                ValidIssuer = Issuer,
                ValidAudience = _clientId,
                IssuerSigningKeys = configuration.SigningKeys,
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,
            });
            if (!result.IsValid)
            {
                logger.LogInformation("An Apple ID token was refused: {Reason}", result.Exception?.Message);
                return null;
            }

            var email = result.ClaimsIdentity.FindFirst("email")?.Value;
            // Apple sends email_verified as a boolean or as the text "true".
            var verified = bool.TryParse(result.ClaimsIdentity.FindFirst("email_verified")?.Value, out var value) && value;
            return string.IsNullOrWhiteSpace(email) ? null : new AppleIdentity(email, verified);
        }
        catch (Exception e) when (e is InvalidOperationException or HttpRequestException or IOException or ArgumentException)
        {
            logger.LogWarning("An Apple ID token could not be checked: {Reason}", e.Message);
            return null;
        }
    }
}
