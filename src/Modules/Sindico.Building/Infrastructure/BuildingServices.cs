using Sindico.Common.Knowledge;
using Sindico.Common.Security;
using Sindico.Common.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.Building.Infrastructure;

/// <summary>
///     Registers what the areas of the module share: the history of a unit and what the building knows about itself.
/// </summary>
public sealed class BuildingServices : IServiceRegistration
{
    public void Register(IServiceCollection services, IConfiguration config)
    {
        services.AddScoped<IUnitHistory, BuildingUnitHistory>();
        services.AddScoped<IBuildingKnowledge, BuildingKnowledge>();
    }
}
