using System.Reflection;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.Common.Services;

/// <summary>
///     Defines the services one area of a module adds to the application.
/// </summary>
/// <remarks>
///     Each area keeps its own in a class of its module, beside what it registers, so a new area adds a file and no
///     line to the startup of the API. Implementations are discovered by <see cref="ServiceDiscovery" />.
/// </remarks>
public interface IServiceRegistration
{
    /// <summary>
    ///     Adds the services of the area.
    /// </summary>
    /// <param name="services">The services of the application.</param>
    /// <param name="config">The settings of the application.</param>
    void Register(IServiceCollection services, IConfiguration config);
}

public static class ServiceDiscovery
{
    /// <summary>
    ///     Adds the services every <see cref="IServiceRegistration" /> of the given assemblies registers.
    /// </summary>
    /// <param name="services">The services of the application.</param>
    /// <param name="config">The settings of the application.</param>
    /// <param name="assemblies">The assemblies of the modules.</param>
    /// <returns>The same <paramref name="services" />, for chaining.</returns>
    /// <remarks>
    ///     The registrations run in the order of their full type names, so the services are the same on every start.
    /// </remarks>
    public static IServiceCollection AddModuleServices(this IServiceCollection services, IConfiguration config, IEnumerable<Assembly> assemblies)
    {
        var types = assemblies
            .SelectMany(a => a.GetTypes())
            .Where(t => t is { IsAbstract: false, IsInterface: false } && typeof(IServiceRegistration).IsAssignableFrom(t))
            .OrderBy(t => t.FullName, StringComparer.Ordinal);

        foreach (var type in types)
            ((IServiceRegistration)Activator.CreateInstance(type)!).Register(services, config);

        return services;
    }
}
