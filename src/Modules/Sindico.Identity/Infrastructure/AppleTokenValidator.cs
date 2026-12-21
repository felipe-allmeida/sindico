using Sindico.Common.Security;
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
///     The keys are fetched from Apple's OpenID configuration and cached by the configuration manager. Only RS256
///     is accepted, as Apple signs. The expiry is checked by the clock of the server (<see cref="TokenLifetime" />).
/// </remarks>
public sealed class AppleTokenValidator : IAppleTokenValidator
{
    private const string Issuer = "https://appleid.apple.com";

    private readonly string _clientId;
    private readonly ILogger<AppleTokenValidator> _logger;
    private readonly TimeProvider _clock;
    private readonly IConfigurationManager<OpenIdConnectConfiguration> _configuration;
    private readonly JsonWebTokenHandler _handler = new();

    /// <summary>
    ///     Creates the validator that asks Apple for its keys.
    /// </summary>
    public AppleTokenValidator(IOptions<AppleOptions> options, ILogger<AppleTokenValidator> logger, TimeProvider clock)
        : this(options, logger, clock, new ConfigurationManager<OpenIdConnectConfiguration>(
            Issuer + "/.well-known/openid-configuration", new OpenIdConnectConfigurationRetriever()))
    {
    }

    /// <summary>
    ///     Creates the validator with the given source of Apple's keys.
    /// </summary>
    internal AppleTokenValidator(
        IOptions<AppleOptions> options, ILogger<AppleTokenValidator> logger, TimeProvider clock,
        IConfigurationManager<OpenIdConnectConfiguration> configuration)
    {
        _clientId = options.Value.ClientId.Trim();
        _logger = logger;
        _clock = clock;
        _configuration = configuration;
    }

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
                ValidAlgorithms = [SecurityAlgorithms.RsaSha256],
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = true,
                LifetimeValidator = (notBefore, expires, _, parameters) =>
                    TokenLifetime.IsCurrent(notBefore, expires, _clock.GetUtcNow(), parameters.ClockSkew),
                ValidateIssuerSigningKey = true,
            });
            if (!result.IsValid)
            {
                _logger.LogInformation("An Apple ID token was refused: {Reason}", result.Exception?.Message);
                return null;
            }

            var email = result.ClaimsIdentity.FindFirst("email")?.Value;
            // Apple sends email_verified as a boolean or as the text "true".
            var verified = bool.TryParse(result.ClaimsIdentity.FindFirst("email_verified")?.Value, out var value) && value;
            return string.IsNullOrWhiteSpace(email) ? null : new AppleIdentity(email, verified);
        }
        catch (Exception e) when (e is InvalidOperationException or HttpRequestException or IOException or ArgumentException)
        {
            _logger.LogWarning("An Apple ID token could not be checked: {Reason}", e.Message);
            return null;
        }
    }
}
