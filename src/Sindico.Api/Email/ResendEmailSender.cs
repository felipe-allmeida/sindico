using System.Net.Http.Headers;
using System.Net.Http.Json;
using Sindico.Common.Email;
using Microsoft.Extensions.Options;

namespace Sindico.Api.Email;

/// <summary>
///     An <see cref="IEmailSender" /> that sends each message as plain text through the Resend API.
/// </summary>
/// <remarks>
///     A refusal is logged with the status code only and thrown as <see cref="EmailNotSentException" />: the key,
///     the recipient and the text of the message are never logged, nor is the answer of Resend, which can repeat them.
/// </remarks>
public sealed class ResendEmailSender : IEmailSender
{
    private const string Endpoint = "https://api.resend.com/emails";

    private readonly HttpClient _http;
    private readonly ResendOptions _options;
    private readonly ILogger<ResendEmailSender> _logger;

    /// <summary>
    ///     Creates the sender that posts messages to Resend.
    /// </summary>
    public ResendEmailSender(HttpClient http, IOptions<ResendOptions> options, ILogger<ResendEmailSender> logger)
    {
        _http = http;
        _options = options.Value;
        _logger = logger;
    }

    public bool IsConfigured => true;

    public async Task SendAsync(string to, string subject, string body, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, Endpoint)
        {
            Content = JsonContent.Create(new { from = _options.From.Trim(), to = new[] { to }, subject, text = body }),
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _options.ApiKey.Trim());

        using var response = await _http.SendAsync(request, ct);
        if (response.IsSuccessStatusCode) return;

        var status = (int)response.StatusCode;
        _logger.LogWarning("Resend refused an e-mail with status {Status}", status);
        throw new EmailNotSentException(status);
    }
}
