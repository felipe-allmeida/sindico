using Sindico.Audit.Infrastructure;
using Sindico.Common.Audit;
using Sindico.Api.Email;
using Sindico.Common.Email;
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

        // Uploaded receipts and quotes. With Files:BlobContainer (the address of a container of Azure Blob Storage)
        // they go there, reached with the identity of the app and no key. Otherwise they go to a folder, which
        // outside development must be set to a disk that is backed up.
        var blobContainer = config["Files:BlobContainer"];
        if (!string.IsNullOrWhiteSpace(blobContainer))
        {
            services.AddSingleton<Sindico.Common.Files.IFileStore>(new BlobFileStore(
                new Azure.Storage.Blobs.BlobContainerClient(new Uri(blobContainer), new Azure.Identity.DefaultAzureCredential())));
        }
        else
        {
            var filesRoot = config["Files:Root"];
            if (string.IsNullOrWhiteSpace(filesRoot))
            {
                if (!env.IsDevelopment()) throw new InvalidOperationException("The Files:Root setting is missing.");
                filesRoot = Path.Combine(env.ContentRootPath, "var", "files");
            }

            services.AddSingleton<Sindico.Common.Files.IFileStore>(new Sindico.Common.Files.DiskFileStore(filesRoot));
        }

        services.Configure<SiteOptions>(config.GetSection("Site"));

        // E-mail goes through Resend when its key and sender are both set; otherwise it is only logged in
        // Development and refused elsewhere.
        var resend = config.GetSection("Resend").Get<ResendOptions>() ?? new ResendOptions();
        if (resend.IsConfigured)
        {
            services.Configure<ResendOptions>(config.GetSection("Resend"));
            services.AddHttpClient<IEmailSender, ResendEmailSender>(http => http.Timeout = TimeSpan.FromSeconds(10));
        }
        else if (env.IsDevelopment())
            services.AddSingleton<IEmailSender, LogEmailSender>();
        else
            services.AddSingleton<IEmailSender, MissingEmailSender>();

        return services;
    }
}
