using Microsoft.Extensions.DependencyInjection;
using Sindico.Audit.Infrastructure;
using Sindico.Common.Audit;
using Sindico.Persistence.Jobs;

namespace Sindico.Audit;

/// <summary>
///     Registers what the Audit module offers to the application.
/// </summary>
public static class AuditModule
{
    /// <summary>
    ///     Registers the record of changes and of reads of personal data, and the job that keeps old records short.
    /// </summary>
    public static IServiceCollection AddAuditModule(this IServiceCollection services)
    {
        services.AddScoped<AuditContext>();
        services.AddScoped<ChangeLogInterceptor>();
        services.AddScoped<IAccessLog, AccessLog>();
        services.AddScoped<ChangeHistory>();
        services.AddScoped<AccessHistory>();
        services.AddScoped<IChangeTrail, ChangeTrail>();
        services.AddJob<OldAuditRecords, ChangeNames>();
        return services;
    }
}
