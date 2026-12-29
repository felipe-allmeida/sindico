using Anthropic;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Sindico.Conversation.Infrastructure;

/// <summary>
///     Holds the settings of the Claude API, from the <c>Anthropic</c> section of the configuration.
/// </summary>
/// <remarks>
///     The key is a secret and comes from the environment. Without it the conversation uses only the numbered options.
/// </remarks>
public sealed class AnthropicOptions
{
    public string ApiKey { get; set; } = "";

    /// <summary>
    ///     Gets or sets the model that reads the messages. Reading a short message is a classification, so the fast,
    ///     low-cost model is the default.
    /// </summary>
    public string Model { get; set; } = "claude-haiku-5-5";

    /// <summary>
    ///     Gets or sets the model that transcribes scanned documents. It runs once per document, so a more careful
    ///     model is worth its cost here.
    /// </summary>
    public string ReadingModel { get; set; } = "claude-sonnet-5-5";

    /// <summary>
    ///     Gets or sets the model that answers questions from the documents of the building. Finding the right
    ///     clause in a long convention takes more care than classifying a short message.
    /// </summary>
    public string AnswerModel { get; set; } = "claude-sonnet-5-5";

    /// <summary>
    ///     Gets or sets the handler the calls to Claude go through, or <see langword="null" /> to call the API itself.
    /// </summary>
    /// <remarks>
    ///     Never read from the configuration. Tests set it to answer in place of the API.
    /// </remarks>
    public HttpMessageHandler? Transport { get; set; }

    public bool IsConfigured => ApiKey.Trim().Length > 0;

    /// <summary>
    ///     Gets the price of each model, in dollars per million tokens, by the name of the model.
    /// </summary>
    public Dictionary<string, Sindico.Conversation.Domain.ModelPrice> Prices { get; } = new(StringComparer.Ordinal);

    /// <summary>
    ///     Gets or sets how many reais one dollar costs, to turn the prices of the models into reais.
    /// </summary>
    public decimal DollarInReais { get; set; }

    /// <summary>
    ///     Returns what the tokens of one call to a model cost, in reais, or <see langword="null" /> when the model or
    ///     the dollar has no price in the configuration.
    /// </summary>
    public decimal? CostOf(string model, Sindico.Conversation.Domain.ModelTokens tokens) =>
        DollarInReais > 0 && Prices.TryGetValue(model, out var price)
            ? Math.Round(price.Dollars(tokens) * DollarInReais, 6, MidpointRounding.AwayFromZero)
            : null;

    /// <summary>
    ///     Returns a client of the Claude API with these settings.
    /// </summary>
    /// <remarks>
    ///     Through a <see cref="Transport" /> the client does not retry, so a failure shows on the first call.
    /// </remarks>
    public AnthropicClient CreateClient() => Transport is null
        ? new AnthropicClient { ApiKey = ApiKey.Trim() }
        : new AnthropicClient { ApiKey = ApiKey.Trim(), HttpClient = new HttpClient(Transport, disposeHandler: false), MaxRetries = 0 };
}

/// <summary>
///     Holds the one client of the Claude API the whole server shares, with the settings it was made from.
/// </summary>
/// <remarks>
///     The callers of the model live in the scope of a request, because each one records what it spent for the condo
///     of that scope. The client lives here, so that a scope does not open connections of its own.
/// </remarks>
public sealed class ClaudeConnection(IOptions<AnthropicOptions> options)
{
    private readonly Lazy<AnthropicClient> _client = new(() => options.Value.CreateClient());

    public AnthropicOptions Options => options.Value;

    public AnthropicClient Client => _client.Value;
}

/// <summary>
///     Writes to the log what one call to Claude consumed.
/// </summary>
/// <remarks>
///     The cost of the service is computed from these numbers, and the cached ones show whether the cache is being
///     hit. Nothing of what was sent or answered is written.
/// </remarks>
public static class ClaudeUsage
{
    /// <param name="call">Which of the calls it was, such as <c>answerer</c>.</param>
    /// <param name="cacheRead">The input tokens read from the cache, which cost a fraction of the others.</param>
    /// <param name="cacheWritten">The input tokens written to the cache by this call.</param>
    public static void Log(ILogger logger, string call, string model, long input, long output, long? cacheRead, long? cacheWritten) =>
        logger.LogInformation(
            "Claude {Call} on {Model} used {InputTokens} input and {OutputTokens} output tokens, {CacheReadTokens} read from the cache and {CacheWrittenTokens} written to it.",
            call, model, input, output, cacheRead ?? 0, cacheWritten ?? 0);
}
