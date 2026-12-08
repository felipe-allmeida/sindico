using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Sindico.Conversation.Infrastructure;

/// <summary>
///     Holds the settings of the WhatsApp Cloud API, from the <c>Meta</c> section of the configuration.
/// </summary>
/// <remarks>
///     The access token, the app secret and the verify token are secrets and come from the environment.
/// </remarks>
public sealed class MetaOptions
{
    public string PhoneNumberId { get; set; } = "";
    public string AccessToken { get; set; } = "";
    public string AppSecret { get; set; } = "";
    public string VerifyToken { get; set; } = "";

    /// <summary>
    ///     Gets or sets the version of the Graph API, such as <c>v21.0</c>. Empty lets Meta use the default version
    ///     of the app.
    /// </summary>
    public string ApiVersion { get; set; } = "";

    /// <summary>
    ///     Gets a value indicating whether messages from Meta can be checked: the webhook refuses everything
    ///     without the app secret and the verify token.
    /// </summary>
    public bool CanReceive => AppSecret.Trim().Length > 0 && VerifyToken.Trim().Length > 0;

    public bool CanSend => PhoneNumberId.Trim().Length > 0 && AccessToken.Trim().Length > 0;
}

/// <summary>
///     Checks that a webhook call was signed by Meta with the secret of the app.
/// </summary>
public static class MetaSignature
{
    public const string Header = "X-Hub-Signature-256";
    private const string Prefix = "sha256=";

    /// <summary>
    ///     Returns the value Meta sends in the signature header for a body.
    /// </summary>
    public static string Of(string appSecret, ReadOnlySpan<byte> body) =>
        Prefix + Convert.ToHexStringLower(HMACSHA256.HashData(Encoding.UTF8.GetBytes(appSecret), body));

    public static bool IsValid(string appSecret, ReadOnlySpan<byte> body, string? header)
    {
        if (string.IsNullOrEmpty(appSecret) || header is null || !header.StartsWith(Prefix, StringComparison.Ordinal)) return false;
        var expected = Encoding.ASCII.GetBytes(Of(appSecret, body));
        var given = Encoding.ASCII.GetBytes(header.ToLowerInvariant());
        return CryptographicOperations.FixedTimeEquals(expected, given);
    }

    /// <summary>
    ///     Compares two secrets without revealing, by the time it takes, where they differ.
    /// </summary>
    public static bool SameSecret(string expected, string? given) =>
        given is not null && CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(expected), Encoding.UTF8.GetBytes(given));
}

/// <summary>
///     Represents a message a person sent, as read from a webhook call.
/// </summary>
/// <param name="Text">The text, or an empty text for a message of another kind, such as a photo.</param>
public sealed record MetaMessage(string Id, string From, string Text);

/// <summary>
///     Reads the messages of a webhook call of the WhatsApp Cloud API.
/// </summary>
public static class MetaPayload
{
    /// <summary>
    ///     Returns the messages people sent to our number. Delivery statuses, messages to other numbers and anything
    ///     malformed are left out.
    /// </summary>
    /// <param name="phoneNumberId">The identifier of our number, or an empty text to accept any.</param>
    public static IReadOnlyList<MetaMessage> Messages(ReadOnlySpan<byte> body, string phoneNumberId)
    {
        List<MetaMessage> found = [];
        JsonDocument document;
        try
        {
            document = JsonDocument.Parse(body.ToArray());
        }
        catch (JsonException)
        {
            return found;
        }

        using (document)
        {
            foreach (var entry in Items(document.RootElement, "entry"))
            foreach (var change in Items(entry, "changes"))
            {
                if (!change.TryGetProperty("value", out var value) || value.ValueKind != JsonValueKind.Object) continue;
                var number = value.TryGetProperty("metadata", out var metadata) ? Text(metadata, "phone_number_id") : "";
                if (phoneNumberId.Length > 0 && number != phoneNumberId) continue;

                foreach (var message in Items(value, "messages"))
                {
                    var (id, from) = (Text(message, "id"), Text(message, "from"));
                    if (id.Length == 0 || from.Length == 0) continue;
                    var text = Text(message, "type") == "text" && message.TryGetProperty("text", out var content) ? Text(content, "body") : "";
                    found.Add(new MetaMessage(id, from, text));
                }
            }
        }

        return found;
    }

    private static IEnumerable<JsonElement> Items(JsonElement parent, string name) =>
        parent.ValueKind == JsonValueKind.Object && parent.TryGetProperty(name, out var items) && items.ValueKind == JsonValueKind.Array
            ? items.EnumerateArray()
            : [];

    private static string Text(JsonElement parent, string name) =>
        parent.ValueKind == JsonValueKind.Object && parent.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString() ?? ""
            : "";
}

/// <summary>
///     Sends a text to a phone through the channel.
/// </summary>
public interface IChatSender
{
    bool IsConfigured { get; }

    /// <summary>
    ///     Sends the text and returns whether the channel accepted it.
    /// </summary>
    Task<bool> SendAsync(string to, string text, CancellationToken ct);
}

/// <summary>
///     Sends texts through the WhatsApp Cloud API.
/// </summary>
/// <remarks>
///     Without the number and the access token it sends nothing and says so in the log. Neither the phone nor the
///     text is written to the log.
/// </remarks>
public sealed class MetaSender(HttpClient http, IOptions<MetaOptions> options, ILogger<MetaSender> logger) : IChatSender
{
    private readonly MetaOptions _options = options.Value;

    public bool IsConfigured => _options.CanSend;

    public async Task<bool> SendAsync(string to, string text, CancellationToken ct)
    {
        if (!IsConfigured)
        {
            logger.LogWarning("A WhatsApp reply was not sent: the number or the access token is not configured.");
            return false;
        }

        using var request = new HttpRequestMessage(HttpMethod.Post, Address(_options))
        {
            Content = JsonContent.Create(new
            {
                messaging_product = "whatsapp",
                to,
                type = "text",
                text = new { body = text, preview_url = false },
            }),
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _options.AccessToken.Trim());

        using var response = await http.SendAsync(request, ct);
        if (!response.IsSuccessStatusCode)
            logger.LogError("Meta refused a WhatsApp reply with status {Status}.", (int)response.StatusCode);
        return response.IsSuccessStatusCode;
    }

    /// <summary>
    ///     Returns the address that sends messages from our number.
    /// </summary>
    public static Uri Address(MetaOptions options)
    {
        var version = options.ApiVersion.Trim().Trim('/');
        return new Uri($"https://graph.facebook.com/{(version.Length > 0 ? version + "/" : "")}{options.PhoneNumberId.Trim()}/messages");
    }
}
