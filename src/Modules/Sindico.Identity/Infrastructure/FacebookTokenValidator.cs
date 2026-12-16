using System.Net.Http.Json;
using System.Text.Json;
using Sindico.Identity.Contracts;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Sindico.Identity.Infrastructure;

/// <summary>
///     Checks a Facebook access token with the Graph API: that it is valid and was issued to this application,
///     and then reads the e-mail of the account.
/// </summary>
/// <remarks>
///     The token is checked with <c>debug_token</c>, authenticated by the app ID and secret. The app secret goes
///     only in that query string and is never logged: refusals are logged without the text of the request or of
///     the exception, which can carry the address. The e-mail counts as proven, as Facebook only returns one it has
///     confirmed.
/// </remarks>
public sealed class FacebookTokenValidator : IFacebookTokenValidator
{
    private const string Graph = "https://graph.facebook.com";

    private readonly HttpClient _http;
    private readonly string _appId;
    private readonly string _appSecret;
    private readonly ILogger<FacebookTokenValidator> _logger;

    /// <summary>
    ///     Creates the validator that asks the Graph API about the token.
    /// </summary>
    public FacebookTokenValidator(HttpClient http, IOptions<FacebookOptions> options, ILogger<FacebookTokenValidator> logger)
    {
        _http = http;
        _appId = options.Value.AppId.Trim();
        _appSecret = options.Value.AppSecret.Trim();
        _logger = logger;
    }

    public bool IsConfigured => _appId.Length > 0 && _appSecret.Length > 0;

    public async Task<FacebookIdentity?> ValidateAsync(string accessToken, CancellationToken ct)
    {
        if (!IsConfigured) return null;
        try
        {
            var token = Uri.EscapeDataString(accessToken);
            var app = Uri.EscapeDataString($"{_appId}|{_appSecret}");
            var proof = await GetAsync($"{Graph}/debug_token?input_token={token}&access_token={app}", ct);
            if (proof is null) return null;

            var data = proof.Value.TryGetProperty("data", out var node) && node.ValueKind == JsonValueKind.Object ? node : (JsonElement?)null;
            var valid = data is { } d && d.TryGetProperty("is_valid", out var isValid) && isValid.ValueKind == JsonValueKind.True;
            var issuedTo = data is { } e && e.TryGetProperty("app_id", out var appId) ? appId.ToString() : null;
            if (!valid || issuedTo != _appId)
            {
                _logger.LogInformation("A Facebook access token was refused: it is not valid or was issued to another app");
                return null;
            }

            var me = await GetAsync($"{Graph}/me?fields=email&access_token={token}", ct);
            if (me is null) return null;
            var email = me.Value.TryGetProperty("email", out var mail) && mail.ValueKind == JsonValueKind.String ? mail.GetString() : null;
            return new FacebookIdentity(string.IsNullOrWhiteSpace(email) ? null : email);
        }
        catch (Exception e) when (e is HttpRequestException or JsonException or InvalidOperationException or TaskCanceledException)
        {
            // Not the message: it can carry the address of the request, with the app secret.
            _logger.LogWarning("A Facebook access token could not be checked: {Error}", e.GetType().Name);
            return null;
        }
    }

    private async Task<JsonElement?> GetAsync(string url, CancellationToken ct)
    {
        using var response = await _http.GetAsync(url, ct);
        if (!response.IsSuccessStatusCode)
        {
            _logger.LogInformation("Facebook refused a request: {Status}", (int)response.StatusCode);
            return null;
        }

        var body = await response.Content.ReadFromJsonAsync<JsonElement>(ct);
        return body.ValueKind == JsonValueKind.Object ? body : null;
    }
}
