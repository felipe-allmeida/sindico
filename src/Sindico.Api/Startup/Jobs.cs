using Sindico.Common.Files;
using Sindico.Persistence.Jobs;

namespace Sindico.Api.Startup;

public static class Jobs
{
    /// <summary>
    ///     Registers the queue of background jobs and, where this process does them, the runner and the daily check
    ///     of the file store.
    /// </summary>
    /// <remarks>
    ///     The Worker always does the jobs. The API does them too unless <c>Jobs:RunInApi</c> is <c>false</c>, which
    ///     is set where a Worker runs beside it; where only the API runs (one container on Azure App Service) it keeps
    ///     doing them. The two may run together: each job is claimed by one of them.
    /// </remarks>
    public static IServiceCollection AddSindicoJobs(this IServiceCollection services, IConfiguration config, RunMode mode)
    {
        services.Configure<JobOptions>(config.GetSection("Jobs"));
        services.AddJobQueue();

        services.AddScoped<IFileOwner, Sindico.Building.Infrastructure.BuildingFiles>();
        services.AddScoped<IFileOwner, Sindico.Finance.Infrastructure.FinanceFiles>();
        services.AddScoped<IFileOwner, Sindico.Service.Infrastructure.ServiceFiles>();
        services.AddScoped<IFileOwner, Sindico.Tickets.Infrastructure.TicketFiles>();
        services.AddScoped<Sindico.Conversation.Infrastructure.DraftFiles>();
        services.AddScoped<IFileOwner>(sp => sp.GetRequiredService<Sindico.Conversation.Infrastructure.DraftFiles>());
        services.AddScoped<IExpiringFiles>(sp => sp.GetRequiredService<Sindico.Conversation.Infrastructure.DraftFiles>());

        if (RunsJobs(mode, config))
        {
            services.AddHostedService<JobRunner>();
            services.AddHostedService<FileSweep>();
        }

        return services;
    }

    /// <summary>
    ///     Determines whether this process does the background jobs.
    /// </summary>
    public static bool RunsJobs(RunMode mode, IConfiguration config) =>
        mode == RunMode.Worker || (mode == RunMode.Api && config.GetValue("Jobs:RunInApi", true));
}
