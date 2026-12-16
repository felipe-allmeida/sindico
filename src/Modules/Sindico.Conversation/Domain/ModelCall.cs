using Sindico.Common.Tenancy;

namespace Sindico.Conversation.Domain;

/// <summary>
///     Specifies what a call to the model was made for.
/// </summary>
public enum ModelTask
{
    /// <summary>Reading what a person wrote in the conversation, to classify it.</summary>
    Interpret = 1,

    /// <summary>Answering a question of a person from the documents of the building.</summary>
    Answer = 2,

    /// <summary>Transcribing a scanned document the team sent.</summary>
    Transcribe = 3,

    /// <summary>Reading the units and people of a roster the team imports.</summary>
    ReadRoster = 4,
}

/// <summary>
///     Represents one call to the model made for a condo, with the tokens it used and what it cost.
/// </summary>
/// <remarks>
///     Nothing of what was sent or answered is kept: no text, no name, no phone. The cost is worked out when the
///     call is made, from the prices in the configuration at that moment, so a later change of prices does not
///     rewrite what was spent.
/// </remarks>
public sealed class ModelCall : ITenantOwned
{
    public const int ModelMaxLength = 80;

    private ModelCall() { }

    /// <param name="cost">What the call cost, in reais.</param>
    public ModelCall(DateTimeOffset at, ModelTask task, string model, ModelTokens tokens, decimal cost)
    {
        Id = Guid.CreateVersion7();
        At = at;
        Task = task;
        Model = model.Length <= ModelMaxLength ? model : model[..ModelMaxLength];
        InputTokens = tokens.Input;
        OutputTokens = tokens.Output;
        CacheReadTokens = tokens.CacheRead;
        CacheWriteTokens = tokens.CacheWritten;
        Cost = cost;
    }

    public Guid Id { get; private set; }
    public Guid CondoId { get; private set; }
    public DateTimeOffset At { get; private set; }
    public ModelTask Task { get; private set; }
    public string Model { get; private set; } = "";

    /// <summary>
    ///     Gets the input tokens paid at the full price, outside the cache.
    /// </summary>
    public long InputTokens { get; private set; }

    public long OutputTokens { get; private set; }
    public long CacheReadTokens { get; private set; }
    public long CacheWriteTokens { get; private set; }

    /// <summary>
    ///     Gets what the call cost, in reais.
    /// </summary>
    public decimal Cost { get; private set; }
}

/// <summary>
///     Represents the tokens one call to the model used.
/// </summary>
/// <param name="Input">The input tokens paid at the full price, outside the cache.</param>
/// <param name="CacheRead">The input tokens read from the cache.</param>
/// <param name="CacheWrittenMinutes">The input tokens written to the cache that lasts five minutes.</param>
/// <param name="CacheWrittenHour">The input tokens written to the cache that lasts one hour.</param>
public sealed record ModelTokens(long Input, long Output, long CacheRead, long CacheWrittenMinutes, long CacheWrittenHour)
{
    /// <summary>
    ///     Gets every input token written to the cache, whatever it lasts.
    /// </summary>
    public long CacheWritten => CacheWrittenMinutes + CacheWrittenHour;
}

/// <summary>
///     Represents the price of one model, in dollars per million tokens, as Anthropic publishes it.
/// </summary>
/// <remarks>
///     Read from the configuration (<c>Anthropic:Prices:&lt;model&gt;</c>), never written in the code, so a new price
///     or a new model needs no release.
/// </remarks>
public sealed class ModelPrice
{
    public decimal Input { get; set; }
    public decimal Output { get; set; }
    public decimal CacheRead { get; set; }

    /// <summary>
    ///     Gets or sets the price of writing to the cache that lasts five minutes.
    /// </summary>
    public decimal CacheWrite { get; set; }

    /// <summary>
    ///     Gets or sets the price of writing to the cache that lasts one hour.
    /// </summary>
    public decimal CacheWriteHour { get; set; }

    /// <summary>
    ///     Returns what the tokens of one call cost, in dollars.
    /// </summary>
    public decimal Dollars(ModelTokens tokens) =>
        (tokens.Input * Input + tokens.Output * Output + tokens.CacheRead * CacheRead
         + tokens.CacheWrittenMinutes * CacheWrite + tokens.CacheWrittenHour * CacheWriteHour) / 1_000_000m;
}
