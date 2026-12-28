using Sindico.Common.Security;
using Sindico.Common.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.Units.Infrastructure;

/// <summary>
///     Registers what answers about the units and reads the roster of residents.
/// </summary>
public sealed class UnitServices : IServiceRegistration
{
    public void Register(IServiceCollection services, IConfiguration config)
    {
        services.AddScoped<PartDirectory>();
        services.AddScoped<IPartDirectory>(sp => sp.GetRequiredService<PartDirectory>());
        services.AddScoped<IUnitCensus, UnitCensus>();
        services.AddScoped<IUnitDirectory, UnitDirectory>();
        services.AddScoped<IUnitLabels, UnitLabels>();
        services.AddScoped<RosterDesk>();
        services.AddScoped<IMembershipObserver, UnitDepartures>();
    }
}
