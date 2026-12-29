using Sindico.Audit;
using Sindico.Audit.Infrastructure;
using Sindico.Building;
using Sindico.Common.Infrastructure.Email;
using Sindico.Common.Infrastructure.Storage;
using Sindico.Common.Results;
using Sindico.Common.Site;
using Sindico.Common.Tenancy;
using Sindico.Conversation;
using Sindico.Finance;
using Sindico.Identity;
using Sindico.Persistence;
using Sindico.Service;
using Sindico.Tickets;
using Sindico.Units;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Localization;

namespace Sindico.Api.Startup;

public static class Core
{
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

        services.AddDbContext<AppDbContext>((sp, options) => options
            .UseSqlServer(config.GetConnectionString("Database"), sql => sql.MigrationsAssembly("Sindico.Persistence"))
            .UseSnakeCaseNamingConvention()
            .AddInterceptors(sp.GetRequiredService<ChangeLogInterceptor>()));

        services.Configure<SiteOptions>(config.GetSection("Site"));
        services.AddFileStore(config, env);
        services.AddEmail(config, env);

        // Each module registers what it offers. Where several modules answer the same question (who is told when a
        // person leaves, which module has history of a unit), they are asked in this order.
        services.AddAuditModule();
        services.AddUnitsModule();
        services.AddIdentityModule(config);
        services.AddTicketsModule();
        services.AddFinanceModule();
        services.AddBuildingModule();
        services.AddServiceModule();
        services.AddConversationModule(config);

        return services;
    }
}
