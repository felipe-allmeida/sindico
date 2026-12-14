using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Logging;
using Sindico.Common.Conversation;
using Sindico.Common.Files;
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
    ///     Gets or sets the name of the message template, approved by Meta, that tells a person there is a new
    ///     notice. Its text takes two values: the name of the building and the title of the notice. Empty sends no
    ///     template, and who did not write in the last day gets the notice when they next write.
    /// </summary>
    public string NoticeTemplate { get; set; } = "";

    /// <summary>
    ///     Gets or sets the language the template was approved in.
    /// </summary>
    public string TemplateLanguage { get; set; } = "pt_BR";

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
/// <param name="Text">The text typed or the text of the button pressed, or an empty text for a message of another kind, such as a photo.</param>
/// <param name="Media">The photo or document that came in the message, still to be downloaded from Meta.</param>
/// <param name="Unreadable">Whether the message is of a kind the conversation does not read, such as audio or video.</param>
public sealed record MetaMessage(string Id, string From, string Text, MetaMediaRef? Media = null, bool Unreadable = false);

/// <summary>
///     Represents what Meta tells us happened to a message we sent: it left, it reached the phone, it was read
///     or it failed.
/// </summary>
/// <param name="MessageId">The identifier Meta gave the message we sent.</param>
/// <param name="Status">The status as Meta names it: "sent", "delivered", "read" or "failed".</param>
/// <param name="ErrorCode">The code of the first error of a failure, or nothing.</param>
/// <param name="ErrorTitle">The short description Meta gives of that error, or an empty text.</param>
public sealed record MetaStatus(string MessageId, string Status, int? ErrorCode = null, string ErrorTitle = "")
{
    public bool Failed => Status == "failed";
}

/// <summary>
///     Represents a file Meta holds for a message that was received.
/// </summary>
/// <param name="Id">The identifier Meta gave the file.</param>
/// <param name="Name">The name of the file, when the person sent a document.</param>
public sealed record MetaMediaRef(string Id, string Name);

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
                    var kind = Text(message, "type");
                    var text = kind switch
                    {
                        "text" when message.TryGetProperty("text", out var content) => Text(content, "body"),
                        "button" when message.TryGetProperty("button", out var button) => Text(button, "text"),
                        _ => "",
                    };
                    MetaMediaRef? media = null;
                    if (kind is "image" or "document" && message.TryGetProperty(kind, out var file) && Text(file, "id") is { Length: > 0 } mediaId)
                    {
                        media = new MetaMediaRef(mediaId, Text(file, "filename"));
                        text = Text(file, "caption");
                    }

                    found.Add(new MetaMessage(id, from, text, media, Unreadable: kind is not ("text" or "button") && media is null));
                }
            }
        }

        return found;
    }

    /// <summary>
    ///     Returns what Meta tells us happened to the messages we sent from our number. Anything malformed is left out.
    /// </summary>
    /// <param name="phoneNumberId">The identifier of our number, or an empty text to accept any.</param>
    public static IReadOnlyList<MetaStatus> Statuses(ReadOnlySpan<byte> body, string phoneNumberId)
    {
        List<MetaStatus> found = [];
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

                foreach (var status in Items(value, "statuses"))
                {
                    var (id, name) = (Text(status, "id"), Text(status, "status"));
                    if (id.Length == 0 || name.Length == 0) continue;
                    var error = Items(status, "errors").FirstOrDefault();
                    int? code = error.ValueKind == JsonValueKind.Object && error.TryGetProperty("code", out var c) && c.TryGetInt32(out var n) ? n : null;
                    found.Add(new MetaStatus(id, name, code, Text(error, "title")));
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
///     Sends texts and files to a phone through the channel.
/// </summary>
public interface IChatSender
{
    bool IsConfigured { get; }

    /// <summary>
    ///     Gets a value indicating whether there is an approved template to tell people about a new notice.
    /// </summary>
    bool HasNoticeTemplate { get; }

    /// <summary>
    ///     Sends the text and returns whether the channel accepted it.
    /// </summary>
    Task<bool> SendAsync(string to, string text, CancellationToken ct);

    /// <summary>
    ///     Sends a stored file, with an optional caption, and returns whether the channel accepted it.
    /// </summary>
    Task<bool> SendFileAsync(string to, ChatFile file, string? caption, CancellationToken ct);

    /// <summary>
    ///     Sends the approved template that tells a person there is a new notice. Unlike a free text, the channel
    ///     accepts it for someone who did not write in the last day.
    /// </summary>
    Task<bool> SendNoticeTemplateAsync(string to, string condoName, string title, CancellationToken ct);
}

/// <summary>
///     Remembers the identifier Meta gave a file already uploaded, so a notice sent to many people uploads each
///     file once.
/// </summary>
public sealed class MetaMediaCache
{
    // Meta keeps an uploaded file for thirty days.
    private static readonly TimeSpan Lifetime = TimeSpan.FromDays(20);
    private readonly System.Collections.Concurrent.ConcurrentDictionary<string, (string Id, DateTimeOffset At)> _ids = new();

    public string? Find(string storageKey, DateTimeOffset now) =>
        _ids.TryGetValue(storageKey, out var found) && now - found.At < Lifetime ? found.Id : null;

    public void Keep(string storageKey, string id, DateTimeOffset now) => _ids[storageKey] = (id, now);
}

/// <summary>
///     Sends texts, files and templates through the WhatsApp Cloud API.
/// </summary>
/// <remarks>
///     Without the number and the access token it sends nothing and says so in the log. Neither the phone nor the
///     text is written to the log; a refusal is logged with the error code Meta gave.
/// </remarks>
public sealed class MetaSender(
    HttpClient http, IOptions<MetaOptions> options, IFileStore files, MetaMediaCache media, TimeProvider clock,
    ILogger<MetaSender> logger) : IChatSender
{
    private readonly MetaOptions _options = options.Value;

    public bool IsConfigured => _options.CanSend;

    public bool HasNoticeTemplate => IsConfigured && _options.NoticeTemplate.Trim().Length > 0;

    public Task<bool> SendAsync(string to, string text, CancellationToken ct) =>
        PostAsync(new { messaging_product = "whatsapp", to, type = "text", text = new { body = text, preview_url = false } }, ct);

    public async Task<bool> SendFileAsync(string to, ChatFile file, string? caption, CancellationToken ct)
    {
        if (!Ready()) return false;
        var id = media.Find(file.StorageKey, clock.GetUtcNow()) ?? await UploadAsync(file, ct);
        if (id is null) return false;

        var text = string.IsNullOrWhiteSpace(caption) ? null : caption;
        return IsImage(file.ContentType)
            ? await PostAsync(new { messaging_product = "whatsapp", to, type = "image", image = new { id, caption = text } }, ct)
            : await PostAsync(new { messaging_product = "whatsapp", to, type = "document", document = new { id, caption = text, filename = file.Name } }, ct);
    }

    public Task<bool> SendNoticeTemplateAsync(string to, string condoName, string title, CancellationToken ct) =>
        PostAsync(new
        {
            messaging_product = "whatsapp",
            to,
            type = "template",
            template = new
            {
                name = _options.NoticeTemplate.Trim(),
                language = new { code = _options.TemplateLanguage.Trim() },
                components = new object[]
                {
                    new
                    {
                        type = "body",
                        parameters = new object[] { new { type = "text", text = OneLine(condoName) }, new { type = "text", text = OneLine(title) } },
                    },
                },
            },
        }, ct);

    /// <summary>
    ///     Returns whether WhatsApp shows a file of this type as a picture. Everything else goes as a document.
    /// </summary>
    public static bool IsImage(string contentType) => contentType is "image/jpeg" or "image/png";

    /// <summary>
    ///     Returns a text as a value of a template: Meta refuses line breaks, tabs and long runs of spaces there.
    /// </summary>
    public static string OneLine(string text) => string.Join(' ', text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));

    /// <summary>
    ///     Returns the address that sends messages from our number.
    /// </summary>
    public static Uri Address(MetaOptions options, string resource = "messages")
    {
        var version = options.ApiVersion.Trim().Trim('/');
        return new Uri($"https://graph.facebook.com/{(version.Length > 0 ? version + "/" : "")}{options.PhoneNumberId.Trim()}/{resource}");
    }

    /// <summary>
    ///     Returns the identifier Meta gave a message it accepted, or an empty text when the body has none. The
    ///     notices of what happened to the message afterwards carry the same identifier.
    /// </summary>
    public static string AcceptedId(string body)
    {
        try
        {
            using var document = JsonDocument.Parse(body);
            return document.RootElement.ValueKind == JsonValueKind.Object
                && document.RootElement.TryGetProperty("messages", out var messages) && messages.ValueKind == JsonValueKind.Array
                && messages.GetArrayLength() > 0 && messages[0].ValueKind == JsonValueKind.Object
                && messages[0].TryGetProperty("id", out var id) && id.ValueKind == JsonValueKind.String
                    ? id.GetString() ?? ""
                    : "";
        }
        catch (JsonException)
        {
            return "";
        }
    }

    /// <summary>
    ///     Returns the error code and subcode of a refusal of Meta, or an empty text when the body has none.
    /// </summary>
    public static string ErrorCode(string body)
    {
        try
        {
            using var document = JsonDocument.Parse(body);
            if (document.RootElement.ValueKind != JsonValueKind.Object || !document.RootElement.TryGetProperty("error", out var error)
                || error.ValueKind != JsonValueKind.Object) return "";
            var code = error.TryGetProperty("code", out var c) && c.ValueKind == JsonValueKind.Number ? c.GetRawText() : "";
            var sub = error.TryGetProperty("error_subcode", out var s) && s.ValueKind == JsonValueKind.Number ? "/" + s.GetRawText() : "";
            return code + sub;
        }
        catch (JsonException)
        {
            return "";
        }
    }

    private bool Ready()
    {
        if (!IsConfigured) logger.LogWarning("A WhatsApp message was not sent: the number or the access token is not configured.");
        return IsConfigured;
    }

    private async Task<bool> PostAsync(object message, CancellationToken ct)
    {
        if (!Ready()) return false;
        using var request = new HttpRequestMessage(HttpMethod.Post, Address(_options))
        {
            Content = JsonContent.Create(message, options: new JsonSerializerOptions { DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull }),
        };
        using var response = await SendAsync(request, ct);
        if (!response.IsSuccessStatusCode) return false;
        // Accepted is not delivered: what happens next comes to the webhook under this same identifier.
        logger.LogInformation("Meta accepted the WhatsApp message {MessageId}.", AcceptedId(await response.Content.ReadAsStringAsync(ct)));
        return true;
    }

    private async Task<string?> UploadAsync(ChatFile file, CancellationToken ct)
    {
        await using var content = files.OpenRead(file.StorageKey);
        if (content is null)
        {
            logger.LogError("A file to send on WhatsApp is not in the file store.");
            return null;
        }

        var part = new StreamContent(content);
        part.Headers.ContentType = new MediaTypeHeaderValue(file.ContentType);
        using var form = new MultipartFormDataContent
        {
            { new StringContent("whatsapp"), "messaging_product" }, { new StringContent(file.ContentType), "type" }, { part, "file", file.Name },
        };
        using var request = new HttpRequestMessage(HttpMethod.Post, Address(_options, "media")) { Content = form };
        using var response = await SendAsync(request, ct);
        if (!response.IsSuccessStatusCode) return null;

        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(ct));
        var id = document.RootElement.TryGetProperty("id", out var value) ? value.GetString() : null;
        if (!string.IsNullOrEmpty(id)) media.Keep(file.StorageKey, id, clock.GetUtcNow());
        return string.IsNullOrEmpty(id) ? null : id;
    }

    private async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _options.AccessToken.Trim());
        var response = await http.SendAsync(request, ct);
        if (!response.IsSuccessStatusCode)
            logger.LogError("Meta refused a WhatsApp message with status {Status} and error code {Code}.",
                (int)response.StatusCode, ErrorCode(await response.Content.ReadAsStringAsync(ct)));
        return response;
    }
}

/// <summary>
///     Downloads a file a person sent, from the channel.
/// </summary>
public interface IChatMedia
{
    /// <summary>
    ///     Returns the bytes of the file, or <see langword="null" /> when it cannot be read or is larger than the
    ///     limit of an uploaded file.
    /// </summary>
    Task<byte[]?> DownloadAsync(string mediaId, CancellationToken ct);
}

/// <summary>
///     Downloads from the WhatsApp Cloud API a file a person sent.
/// </summary>
/// <remarks>
///     Meta first answers with a short-lived address of the file, which is then read with the same access token.
///     Only addresses of Meta are followed.
/// </remarks>
public sealed class MetaMedia(HttpClient http, IOptions<MetaOptions> options, ILogger<MetaMedia> logger) : IChatMedia
{
    private readonly MetaOptions _options = options.Value;

    public async Task<byte[]?> DownloadAsync(string mediaId, CancellationToken ct)
    {
        if (!_options.CanSend || !mediaId.All(char.IsAsciiLetterOrDigit)) return null;
        var version = _options.ApiVersion.Trim().Trim('/');
        using var found = await GetAsync(new Uri($"https://graph.facebook.com/{(version.Length > 0 ? version + "/" : "")}{mediaId}"), ct);
        if (found is null) return null;

        using var document = JsonDocument.Parse(await found.Content.ReadAsStringAsync(ct));
        var address = document.RootElement.TryGetProperty("url", out var url) ? url.GetString() : null;
        if (!IsFromMeta(address)) return null;

        using var file = await GetAsync(new Uri(address!), ct);
        if (file is null || file.Content.Headers.ContentLength > FileRules.MaxSize) return null;
        var bytes = await file.Content.ReadAsByteArrayAsync(ct);
        return bytes.LongLength > FileRules.MaxSize ? null : bytes;
    }

    /// <summary>
    ///     Returns whether an address is a secure address of Meta, the only kind the access token is sent to.
    /// </summary>
    public static bool IsFromMeta(string? address) =>
        Uri.TryCreate(address, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps
        && (uri.Host.EndsWith(".fbsbx.com", StringComparison.OrdinalIgnoreCase) || uri.Host.EndsWith(".facebook.com", StringComparison.OrdinalIgnoreCase)
            || uri.Host.EndsWith(".whatsapp.net", StringComparison.OrdinalIgnoreCase) || uri.Host.EndsWith(".fbcdn.net", StringComparison.OrdinalIgnoreCase));

    private async Task<HttpResponseMessage?> GetAsync(Uri address, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, address);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _options.AccessToken.Trim());
        var response = await http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, ct);
        if (response.IsSuccessStatusCode) return response;
        logger.LogError("Meta refused a file download with status {Status}.", (int)response.StatusCode);
        response.Dispose();
        return null;
    }
}
