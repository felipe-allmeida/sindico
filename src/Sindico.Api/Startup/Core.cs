using Sindico.Audit.Infrastructure;
using Sindico.Common.Audit;
using Sindico.Api.Email;
using Sindico.Common.Email;
using Sindico.Common.Results;
using Sindico.Common.Site;
using Sindico.Common.Tenancy;
using Sindico.Identity.Contracts;
using Sindico.Persistence;
using Sindico.Persistence.Jobs;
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
        services.AddScoped<AuditContext>();
        services.AddScoped<ChangeLogInterceptor>();
        services.AddScoped<IAccessLog, AccessLog>();
        services.AddScoped<ChangeHistory>();
        services.AddScoped<AccessHistory>();
        services.AddScoped<IChangeTrail, ChangeTrail>();
        services.AddScoped<Sindico.Common.Security.IMemberDirectory, Sindico.Identity.Infrastructure.MemberDirectory>();
        services.AddScoped<Sindico.Units.Infrastructure.PartDirectory>();
        services.AddScoped<Sindico.Common.Security.IPartDirectory>(sp => sp.GetRequiredService<Sindico.Units.Infrastructure.PartDirectory>());
        services.AddScoped<Sindico.Common.Security.IPartObserver, Sindico.Finance.Infrastructure.PartAccounts>();
        services.AddScoped<Sindico.Common.Security.IMemberContacts, Sindico.Identity.Infrastructure.MemberContacts>();
        services.AddScoped<Sindico.Common.Security.IUnitCensus, Sindico.Units.Infrastructure.UnitCensus>();
        services.AddScoped<Sindico.Common.Security.IUnitDirectory, Sindico.Units.Infrastructure.UnitDirectory>();
        services.AddScoped<Sindico.Common.Security.IUnitLabels, Sindico.Units.Infrastructure.UnitLabels>();
        services.AddScoped<Sindico.Common.Import.IResidentRegistry, Sindico.Identity.Infrastructure.ResidentRegistry>();
        services.AddScoped<Sindico.Common.Import.IRosterReader, Sindico.Conversation.Infrastructure.ClaudeRosterReader>();
        services.AddScoped<Sindico.Units.Infrastructure.RosterDesk>();
        // Who leaves the condo or changes e-mail: one desk does it, and every module that keeps something of the
        // person is told, in the same save. A unit with history in any module is kept.
        services.AddScoped<Sindico.Identity.Infrastructure.MemberDesk>();
        services.AddScoped<Sindico.Identity.Infrastructure.EmployeeDesk>();
        services.AddScoped<Sindico.Identity.Infrastructure.SharedAccounts>();
        services.AddScoped<Sindico.Common.Security.IMembershipObserver, Sindico.Units.Infrastructure.UnitDepartures>();
        services.AddScoped<Sindico.Common.Security.IMembershipObserver, Sindico.Identity.Infrastructure.RememberedDeviceDepartures>();
        services.AddScoped<Sindico.Common.Security.IMembershipObserver, Sindico.Identity.Infrastructure.PasswordDepartures>();
        services.AddScoped<Sindico.Building.Infrastructure.BookingDepartures>();
        services.AddScoped<Sindico.Common.Security.IMembershipObserver>(provider => provider.GetRequiredService<Sindico.Building.Infrastructure.BookingDepartures>());
        services.AddScoped<Sindico.Common.Security.IUpcomingBookings>(provider => provider.GetRequiredService<Sindico.Building.Infrastructure.BookingDepartures>());
        services.AddScoped<Sindico.Common.Security.IMemberExit, Sindico.Identity.Infrastructure.MemberExit>();
        services.AddScoped<Sindico.Common.Security.IUnitHistory, Sindico.Tickets.Infrastructure.TicketUnitHistory>();
        services.AddScoped<Sindico.Common.Security.IUnitHistory, Sindico.Building.Infrastructure.BuildingUnitHistory>();
        services.AddScoped<Sindico.Common.Security.IUnitHistory, Sindico.Finance.Infrastructure.PaymentUnitHistory>();
        services.AddScoped<Sindico.Common.Security.IUnitHistory, Sindico.Identity.Infrastructure.EmployeeUnitHistory>();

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
        services.AddScoped<Sindico.Common.Email.IMemberMailer, Sindico.Identity.Infrastructure.MemberMailer>();
        services.AddScoped<Sindico.Tickets.Infrastructure.UrgentAlert>();
        services.AddScoped<Sindico.Common.Conversation.IRequestDesk, Sindico.Tickets.Infrastructure.RequestDesk>();
        services.AddScoped<Sindico.Common.Conversation.INoticeBoard, Sindico.Building.Infrastructure.NoticeBoard>();
        services.AddScoped<Sindico.Common.Knowledge.IBuildingKnowledge, Sindico.Building.Infrastructure.BuildingKnowledge>();
        services.AddScoped<Sindico.Building.Infrastructure.BookingDesk>();
        services.AddScoped<Sindico.Building.Infrastructure.BookingCancellation>();
        services.AddScoped<Sindico.Building.Infrastructure.PollDesk>();
        services.AddScoped<Sindico.Common.Conversation.IBallotBox, Sindico.Building.Infrastructure.BallotBox>();
        services.AddScoped<Sindico.Common.Conversation.IBookingDesk>(sp => sp.GetRequiredService<Sindico.Building.Infrastructure.BookingDesk>());
        services.AddScoped<Sindico.Building.Infrastructure.DocumentReader>();
        services.AddScoped<Sindico.Common.Knowledge.IDocumentTranscriber, Sindico.Conversation.Infrastructure.ClaudeTranscriber>();
        services.AddScoped<Sindico.Conversation.Infrastructure.IQuestionAnswerer, Sindico.Conversation.Infrastructure.ClaudeAnswerer>();
        services.AddJob<Sindico.Common.Knowledge.DocumentToRead, Sindico.Building.Infrastructure.DocumentReader>();
        services.AddJob<Sindico.Audit.Infrastructure.OldAuditRecords, Sindico.Audit.Infrastructure.ChangeNames>();
        services.AddJob<Sindico.Building.Infrastructure.ObligationReminder, Sindico.Building.Infrastructure.ObligationReminderSender>();
        services.Configure<Sindico.Conversation.Infrastructure.MetaOptions>(config.GetSection("Meta"));
        services.AddHttpClient<Sindico.Conversation.Infrastructure.IChatSender, Sindico.Conversation.Infrastructure.MetaSender>();
        services.AddSingleton<Sindico.Conversation.Infrastructure.MetaMediaCache>();
        services.AddJob<Sindico.Common.Conversation.NoticeAnnouncement, Sindico.Conversation.Infrastructure.NoticeBroadcast>();
        services.AddJob<Sindico.Common.Conversation.PollAnnouncement, Sindico.Conversation.Infrastructure.PollBroadcast>();
        services.AddJob<Sindico.Common.Conversation.RequestUpdate, Sindico.Conversation.Infrastructure.RequestUpdateSender>();
        services.AddJob<Sindico.Common.Conversation.BookingUpdate, Sindico.Conversation.Infrastructure.RequestUpdateSender>();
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
        services.Configure<AppleOptions>(config.GetSection("Apple"));
        services.AddSingleton<IAppleTokenValidator, Sindico.Identity.Infrastructure.AppleTokenValidator>();
        services.Configure<FacebookOptions>(config.GetSection("Facebook"));
        services.AddHttpClient<IFacebookTokenValidator, Sindico.Identity.Infrastructure.FacebookTokenValidator>();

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
