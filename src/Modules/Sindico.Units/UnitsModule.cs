using Microsoft.Extensions.DependencyInjection;
using Sindico.Common.Security;
using Sindico.Units.Infrastructure;

namespace Sindico.Units;

/// <summary>
///     Registers what the Units module offers to the application.
/// </summary>
public static class UnitsModule
{
    /// <summary>
    ///     Registers the directories of units and parts other modules ask, the import of the roster and what
    ///     happens to the units of a person who leaves the condo.
    /// </summary>
    public static IServiceCollection AddUnitsModule(this IServiceCollection services)
    {
        services.AddScoped<PartDirectory>();
        services.AddScoped<IPartDirectory>(sp => sp.GetRequiredService<PartDirectory>());
        services.AddScoped<IUnitCensus, UnitCensus>();
        services.AddScoped<IUnitDirectory, UnitDirectory>();
        services.AddScoped<IUnitLabels, UnitLabels>();
        services.AddScoped<RosterDesk>();
        services.AddScoped<IMembershipObserver, UnitDepartures>();
        return services;
    }
}
