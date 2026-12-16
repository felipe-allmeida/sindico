using Sindico.Audit.Infrastructure;
using Sindico.Common.Audit;
using Sindico.Common.Email;
using Sindico.Common.Results;
using Sindico.Common.Tenancy;
using Sindico.Identity.Contracts;
using Sindico.Persistence;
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
        services.AddSingleton(new ModelAssemblies(Modules.Assemblies));

        services.AddScoped<TenantContext>();
        services.AddScoped<ITenantContext>(sp => sp.GetRequiredService<TenantContext>());
        services.AddScoped<AuditContext>();
        services.AddScoped<ChangeLogInterceptor>();
        services.AddScoped<IAccessLog, AccessLog>();
        services.AddScoped<Sindico.Common.Security.IMemberDirectory, Sindico.Identity.Infrastructure.MemberDirectory>();
        services.AddScoped<Sindico.Common.Security.IPartDirectory, Sindico.Units.Infrastructure.PartDirectory>();
        services.AddScoped<Sindico.Common.Security.IUnitCensus, Sindico.Units.Infrastructure.UnitCensus>();
        services.AddScoped<Sindico.Common.Security.IUnitDirectory, Sindico.Units.Infrastructure.UnitDirectory>();
        services.AddScoped<Sindico.Common.Import.IResidentRegistry, Sindico.Identity.Infrastructure.ResidentRegistry>();
        services.AddScoped<Sindico.Common.Import.IRosterReader, Sindico.Conversation.Infrastructure.ClaudeRosterReader>();
        services.AddScoped<Sindico.Units.Infrastructure.RosterDesk>();
        // Who leaves the condo or changes e-mail: one desk does it, and every module that keeps something of the
        // person is told, in the same save. A unit with history in any module is kept.
        services.AddScoped<Sindico.Identity.Infrastructure.MemberDesk>();
        services.AddScoped<Sindico.Identity.Infrastructure.SharedAccounts>();
        services.AddScoped<Sindico.Common.Security.IMembershipObserver, Sindico.Units.Infrastructure.UnitDepartures>();
        services.AddScoped<Sindico.Common.Security.IUnitHistory, Sindico.Tickets.Infrastructure.TicketUnitHistory>();
        services.AddScoped<Sindico.Common.Security.IUnitHistory, Sindico.Building.Infrastructure.BuildingUnitHistory>();
        services.AddScoped<Sindico.Common.Security.IUnitHistory, Sindico.Finance.Infrastructure.PaymentUnitHistory>();

        services.AddScoped<Sindico.Common.Service.IServiceTerms, Sindico.Service.Infrastructure.ServiceTermsReader>();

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

        services.AddScoped<Sindico.Common.Security.IPhoneDirectory, Sindico.Identity.Infrastructure.PhoneDirectory>();
        services.AddScoped<Sindico.Common.Security.ITeamDirectory, Sindico.Identity.Infrastructure.TeamDirectory>();
        services.AddScoped<Sindico.Tickets.Infrastructure.UrgentAlert>();
        services.AddScoped<Sindico.Common.Conversation.IRequestDesk, Sindico.Tickets.Infrastructure.RequestDesk>();
        services.AddScoped<Sindico.Common.Conversation.INoticeBoard, Sindico.Building.Infrastructure.NoticeBoard>();
        services.AddScoped<Sindico.Common.Knowledge.IBuildingKnowledge, Sindico.Building.Infrastructure.BuildingKnowledge>();
        services.AddScoped<Sindico.Building.Infrastructure.BookingDesk>();
        services.AddScoped<Sindico.Building.Infrastructure.PollDesk>();
        services.AddScoped<Sindico.Common.Conversation.IBookingDesk>(sp => sp.GetRequiredService<Sindico.Building.Infrastructure.BookingDesk>());
        services.AddSingleton<Sindico.Building.Infrastructure.DocumentReadingQueue>();
        services.AddSingleton<Sindico.Common.Knowledge.IDocumentReadingQueue>(sp => sp.GetRequiredService<Sindico.Building.Infrastructure.DocumentReadingQueue>());
        services.AddHostedService<Sindico.Building.Infrastructure.DocumentReadingWorker>();
        services.AddScoped<Sindico.Building.Infrastructure.DocumentReader>();
        services.AddScoped<Sindico.Common.Knowledge.IDocumentTranscriber, Sindico.Conversation.Infrastructure.ClaudeTranscriber>();
        services.AddScoped<Sindico.Conversation.Infrastructure.IQuestionAnswerer, Sindico.Conversation.Infrastructure.ClaudeAnswerer>();
        services.Configure<Sindico.Conversation.Infrastructure.MetaOptions>(config.GetSection("Meta"));
        services.AddHttpClient<Sindico.Conversation.Infrastructure.IChatSender, Sindico.Conversation.Infrastructure.MetaSender>();
        services.AddSingleton<Sindico.Conversation.Infrastructure.MetaMediaCache>();
        services.AddSingleton<Sindico.Conversation.Infrastructure.AnnouncementQueue>();
        services.AddSingleton<Sindico.Common.Conversation.INoticeAnnouncer>(sp => sp.GetRequiredService<Sindico.Conversation.Infrastructure.AnnouncementQueue>());
        services.AddHostedService<Sindico.Conversation.Infrastructure.AnnouncementWorker>();
        services.AddScoped<Sindico.Conversation.Infrastructure.NoticeBroadcast>();
        services.AddSingleton<Sindico.Conversation.Infrastructure.RequestUpdateQueue>();
        services.AddSingleton<Sindico.Common.Conversation.IRequestUpdates>(sp => sp.GetRequiredService<Sindico.Conversation.Infrastructure.RequestUpdateQueue>());
        services.AddSingleton<Sindico.Common.Conversation.IBookingUpdates>(sp => sp.GetRequiredService<Sindico.Conversation.Infrastructure.RequestUpdateQueue>());
        services.AddHostedService<Sindico.Conversation.Infrastructure.RequestUpdateWorker>();
        services.AddScoped<Sindico.Conversation.Infrastructure.RequestUpdateSender>();
        services.AddScoped<Sindico.Common.Conversation.IAnnouncementLog, Sindico.Conversation.Infrastructure.AnnouncementLog>();
        services.AddHttpClient<Sindico.Conversation.Infrastructure.IChatMedia, Sindico.Conversation.Infrastructure.MetaMedia>();
        services.Configure<Sindico.Conversation.Infrastructure.AnthropicOptions>(config.GetSection("Anthropic"));
        // The callers of the model are scoped: each records what it spent for the condo of its scope.
        services.AddSingleton<Sindico.Conversation.Infrastructure.ClaudeConnection>();
        services.AddScoped<Sindico.Conversation.Infrastructure.IModelMeter, Sindico.Conversation.Infrastructure.ModelMeter>();
        services.AddScoped<Sindico.Common.Conversation.IModelSpend, Sindico.Conversation.Infrastructure.ModelSpending>();
        services.AddScoped<Sindico.Conversation.Infrastructure.IMessageInterpreter, Sindico.Conversation.Infrastructure.ClaudeInterpreter>();
        services.AddScoped<Sindico.Conversation.Infrastructure.ConversationEngine>();
        services.AddSingleton<Sindico.Common.Conversation.IConversation, Sindico.Conversation.Infrastructure.ConversationGateway>();

        services.Configure<OnboardingOptions>(config.GetSection("Onboarding"));
        services.Configure<AdminOptions>(config.GetSection("Admin"));
        services.Configure<GoogleOptions>(config.GetSection("Google"));
        services.AddSingleton<IGoogleTokenValidator, Sindico.Identity.Infrastructure.GoogleTokenValidator>();

        if (env.IsDevelopment())
            services.AddSingleton<IEmailSender, LogEmailSender>();
        else
            services.AddSingleton<IEmailSender, MissingEmailSender>();

        return services;
    }
}

/// <summary>
///     An <see cref="IEmailSender" /> that writes the message to the log instead of sending it.
/// </summary>
/// <remarks>
///     Registered only in the Development environment.
/// </remarks>
public sealed class LogEmailSender(ILogger<LogEmailSender> logger) : IEmailSender
{
    public Task SendAsync(string to, string subject, string body, CancellationToken ct)
    {
        logger.LogInformation("E-mail not sent (development environment) to {To}: {Subject} | {Body}", to, subject, body);
        return Task.CompletedTask;
    }
}

/// <summary>
///     An <see cref="IEmailSender" /> that always throws because no e-mail provider is configured.
/// </summary>
/// <remarks>
///     Registered outside Development until a real provider exists, so a missing configuration fails instead of
///     silently dropping messages.
/// </remarks>
public sealed class MissingEmailSender : IEmailSender
{
    public bool IsConfigured => false;

    public Task SendAsync(string to, string subject, string body, CancellationToken ct) =>
        throw new InvalidOperationException("No e-mail provider is configured.");
}
