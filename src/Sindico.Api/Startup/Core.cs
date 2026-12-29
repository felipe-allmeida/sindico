using Sindico.Audit.Infrastructure;
using Sindico.Common.Audit;
using Sindico.Common.Infrastructure.Email;
using Sindico.Common.Infrastructure.Storage;
using Sindico.Common.Results;
using Sindico.Common.Services;
using Sindico.Common.Site;
using Sindico.Common.Tenancy;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Localization;

namespace Sindico.Api.Startup;

public static class Core
{
    /// <summary>
    ///     Adds what the whole application shares: the session of the condo, the database, the files and the e-mail.
    /// </summary>
    /// <remarks>
    ///     The services of each module are not listed here. Each area of a module declares its own in a class that
    ///     implements <see cref="IServiceRegistration" />, beside what it registers.
    /// </remarks>
    public static IServiceCollection AddSindicoCore(this IServiceCollection services, IConfiguration config, IHostEnvironment env)
    {
        services.AddProblemDetails();
        // A malformed body answers 400 in every environment; by default Development throws, which becomes a 500.
        services.Configure<Microsoft.AspNetCore.Routing.RouteHandlerOptions>(options => options.ThrowOnBadRequest = false);
        services.AddLocalization(options => options.ResourcesPath = "Resources");
        services.AddSingleton(sp => new ErrorLocalizer(
            sp.GetRequiredService<IStringLocalizerFactory>(), [typeof(Error).Assembly, .. Modules.Assemblies]));
        services.AddSingleton(TimeProvider.System);
        services.AddSingleton<Sindico.Common.Security.AttemptLimiter>();
        services.AddSingleton(Modules.EntityMappings);

        services.AddScoped<TenantContext>();
        services.AddScoped<ITenantContext>(sp => sp.GetRequiredService<TenantContext>());
        services.AddScoped<AuditContext>();
        // What each module adds is declared in the module, by its IServiceRegistration classes, and found here.
        services.AddModuleServices(config, Modules.Assemblies);

        services.AddDbContext<AppDbContext>((sp, options) => options
            .UseSqlServer(config.GetConnectionString("Database"), sql => sql.MigrationsAssembly("Sindico.Persistence"))
            .UseSnakeCaseNamingConvention()
            .AddInterceptors(sp.GetRequiredService<ChangeLogInterceptor>()));

        services.Configure<SiteOptions>(config.GetSection("Site"));
        services.AddFileStore(config, env);
        services.AddEmail(config, env);

        return services;
    }
}
