using Microsoft.Extensions.DependencyInjection;
using Sindico.Common.Files;
using Sindico.Common.Service;
using Sindico.Service.Infrastructure;

namespace Sindico.Service;

/// <summary>
///     Registers what the Service module offers to the application.
/// </summary>
public static class ServiceModule
{
    /// <summary>
    ///     Registers the reader of the terms of the service other modules ask, and the files the module keeps.
    /// </summary>
    public static IServiceCollection AddServiceModule(this IServiceCollection services)
    {
        services.AddScoped<IServiceTerms, ServiceTermsReader>();
        services.AddScoped<IFileOwner, ServiceFiles>();
        return services;
    }
}
