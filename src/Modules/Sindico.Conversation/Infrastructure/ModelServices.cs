using Sindico.Common.Conversation;
using Sindico.Common.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.Conversation.Infrastructure;

/// <summary>
///     Registers the connection to the model and the count of what each condo spends with it.
/// </summary>
public sealed class ModelServices : IServiceRegistration
{
    public void Register(IServiceCollection services, IConfiguration config)
    {
        services.Configure<AnthropicOptions>(config.GetSection("Anthropic"));
        // The callers of the model are scoped: each records what it spent for the condo of its scope.
        services.AddSingleton<ClaudeConnection>();
        services.AddScoped<IModelMeter, ModelMeter>();
        services.AddScoped<IModelSpend, ModelSpending>();
    }
}
