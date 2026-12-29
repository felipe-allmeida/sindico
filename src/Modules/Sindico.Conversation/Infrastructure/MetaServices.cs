using Sindico.Common.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.Conversation.Infrastructure;

/// <summary>
///     Registers what sends and fetches messages and media through Meta.
/// </summary>
public sealed class MetaServices : IServiceRegistration
{
    public void Register(IServiceCollection services, IConfiguration config)
    {
        services.Configure<MetaOptions>(config.GetSection("Meta"));
        services.AddHttpClient<IChatSender, MetaSender>();
        services.AddSingleton<MetaMediaCache>();
        services.AddHttpClient<IChatMedia, MetaMedia>();
    }
}
