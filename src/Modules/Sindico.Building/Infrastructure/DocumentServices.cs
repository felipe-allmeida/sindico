using Sindico.Common.Knowledge;
using Sindico.Persistence.Jobs;
using Sindico.Common.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.Building.Infrastructure;

/// <summary>
///     Registers what reads a document after it is uploaded.
/// </summary>
public sealed class DocumentServices : IServiceRegistration
{
    public void Register(IServiceCollection services, IConfiguration config)
    {
        services.AddScoped<DocumentReader>();
        services.AddJob<DocumentToRead, DocumentReader>();
    }
}
