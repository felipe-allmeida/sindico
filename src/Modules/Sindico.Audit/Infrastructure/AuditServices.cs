using Sindico.Common.Audit;
using Sindico.Persistence.Jobs;
using Sindico.Common.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.Audit.Infrastructure;

/// <summary>
///     Registers what records the changes of a condo and who opened personal data.
/// </summary>
public sealed class AuditServices : IServiceRegistration
{
    public void Register(IServiceCollection services, IConfiguration config)
    {
        services.AddScoped<ChangeLogInterceptor>();
        services.AddScoped<IAccessLog, AccessLog>();
        services.AddScoped<ChangeHistory>();
        services.AddScoped<AccessHistory>();
        services.AddScoped<IChangeTrail, ChangeTrail>();
        services.AddJob<OldAuditRecords, ChangeNames>();
    }
}
