using Google.Apis.Auth;
using Sindico.Identity.Contracts;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Sindico.Identity.Infrastructure;

/// <summary>
///     Checks a Google ID token with the library published by Google: signature, expiry and that it was issued to
///     the client ID of this application.
/// </summary>
public sealed class GoogleTokenValidator(IOptions<GoogleOptions> options, ILogger<GoogleTokenValidator> logger) : IGoogleTokenValidator
{
    private readonly string _clientId = options.Value.ClientId.Trim();

    public bool IsConfigured => _clientId.Length > 0;

    public async Task<GoogleIdentity?> ValidateAsync(string idToken, CancellationToken ct)
    {
        if (!IsConfigured) return null;
        try
        {
            var payload = await GoogleJsonWebSignature.ValidateAsync(
                idToken, new GoogleJsonWebSignature.ValidationSettings { Audience = [_clientId] });
            return string.IsNullOrWhiteSpace(payload.Email) ? null : new GoogleIdentity(payload.Email, payload.EmailVerified);
        }
        catch (Exception e) when (e is InvalidJwtException or FormatException or ArgumentException or System.Text.Json.JsonException or Newtonsoft.Json.JsonException)
        {
            logger.LogInformation("A Google ID token was refused: {Reason}", e.Message);
            return null;
        }
    }
}
