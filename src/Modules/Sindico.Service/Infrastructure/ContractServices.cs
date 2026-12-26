using Sindico.Common.Service;
using Sindico.Common.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.Service.Infrastructure;

/// <summary>
///     Registers what reads the terms of the service contract for the other modules.
/// </summary>
public sealed class ContractServices : IServiceRegistration
{
    public void Register(IServiceCollection services, IConfiguration config)
    {
        services.AddScoped<IServiceTerms, ServiceTermsReader>();
    }
}
