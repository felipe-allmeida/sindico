using Anthropic.Models.Messages;
using Sindico.Common.Tenancy;
using Sindico.Conversation.Domain;
using Sindico.Persistence;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Sindico.Conversation.Infrastructure;

/// <summary>
///     Records what each call to the model spent, for the condo of the current scope.
/// </summary>
public interface IModelMeter
{
    /// <summary>
    ///     Records one call that was answered.
    /// </summary>
    /// <remarks>
    ///     It never throws: a call that cannot be recorded is written to the log, and the answer goes on.
    /// </remarks>
    Task RecordAsync(ModelTask task, string model, Usage usage);
}

/// <summary>
///     Records each call to the model as a <see cref="ModelCall" /> of the condo of the current scope, with its cost
///     in reais.
/// </summary>
/// <remarks>
///     <para>
///         The row is saved at once, in a scope of its own, so it does not wait for the work of the caller to be
///         saved and is kept even when that work fails afterwards: the call was paid for either way.
///     </para>
///     <para>
///         A call made outside a condo has nobody to be charged to and is only written to the log.
///     </para>
/// </remarks>
public sealed class ModelMeter(
    TenantContext tenant, IServiceScopeFactory scopes, TimeProvider clock, IOptions<AnthropicOptions> options, ILogger<ModelMeter> logger)
    : IModelMeter
{
    public async Task RecordAsync(ModelTask task, string model, Usage usage)
    {
        if (tenant.CondoId is not { } condoId)
        {
            logger.LogWarning("A call to Claude for {Task} was made outside a condo and is not recorded.", task);
            return;
        }

        var tokens = TokensOf(usage);
        var cost = options.Value.CostOf(model, tokens);
        if (cost is null) logger.LogWarning("The model {Model} or the dollar has no price in the configuration, so its call is recorded at no cost.", model);

        try
        {
            await using var scope = scopes.CreateAsyncScope();
            scope.ServiceProvider.GetRequiredService<TenantContext>().Set(condoId);
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.Add(new ModelCall(clock.GetUtcNow(), task, model, tokens, cost ?? 0));
            await db.SaveChangesAsync(CancellationToken.None);
        }
        catch (Exception e)
        {
            logger.LogError("The use of a call to Claude could not be recorded: {Kind}.", e.GetType().Name);
        }
    }

    /// <summary>
    ///     Returns the tokens of a call as the API reported them.
    /// </summary>
    /// <remarks>
    ///     When the API does not say how long the written cache lasts, the writing is taken as the five-minute one.
    /// </remarks>
    public static ModelTokens TokensOf(Usage usage)
    {
        var written = usage.CacheCreationInputTokens ?? 0;
        var hour = usage.CacheCreation?.Ephemeral1hInputTokens ?? 0;
        var minutes = usage.CacheCreation is { } split ? split.Ephemeral5mInputTokens : written;
        return new ModelTokens(usage.InputTokens, usage.OutputTokens, usage.CacheReadInputTokens ?? 0, minutes, hour);
    }
}
