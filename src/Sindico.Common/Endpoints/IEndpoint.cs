using System.Reflection;
using Microsoft.AspNetCore.Routing;

namespace Sindico.Common.Endpoints;

/// <summary>
///     Defines a single use case exposed as an HTTP endpoint.
/// </summary>
/// <remarks>
///     Each use case lives in its own class and file, and the class is the request handler; there is no mediator.
///     Implementations are discovered by <see cref="EndpointDiscovery" />.
/// </remarks>
public interface IEndpoint
{
    void Map(IEndpointRouteBuilder app);
}

public static class EndpointDiscovery
{
    public static void MapEndpoints(this IEndpointRouteBuilder app, IEnumerable<Assembly> assemblies)
    {
        var types = assemblies
            .SelectMany(a => a.GetTypes())
            .Where(t => t is { IsAbstract: false, IsInterface: false } && typeof(IEndpoint).IsAssignableFrom(t))
            .OrderBy(t => t.FullName, StringComparer.Ordinal);

        foreach (var type in types)
            ((IEndpoint)Activator.CreateInstance(type)!).Map(app);
    }
}
