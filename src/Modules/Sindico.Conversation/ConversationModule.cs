using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Sindico.Common.Conversation;
using Sindico.Common.Files;
using Sindico.Common.Import;
using Sindico.Common.Knowledge;
using Sindico.Conversation.Infrastructure;
using Sindico.Persistence.Jobs;

namespace Sindico.Conversation;

/// <summary>
///     Registers what the Conversation module offers to the application.
/// </summary>
public static class ConversationModule
{
    /// <summary>
    ///     Registers the conversation by WhatsApp (the channel of Meta, the engine and the jobs that announce
    ///     notices, polls and updates), the model of Anthropic with the record of what each condo spent, and the
    ///     readers other modules ask the model for.
    /// </summary>
    public static IServiceCollection AddConversationModule(this IServiceCollection services, IConfiguration config)
    {
        services.Configure<MetaOptions>(config.GetSection("Meta"));
        services.AddHttpClient<IChatSender, MetaSender>();
        services.AddHttpClient<IChatMedia, MetaMedia>();
        services.AddSingleton<MetaMediaCache>();

        services.Configure<AnthropicOptions>(config.GetSection("Anthropic"));
        // The callers of the model are scoped: each records what it spent for the condo of its scope.
        services.AddSingleton<ClaudeConnection>();
        services.AddScoped<IModelMeter, ModelMeter>();
        services.AddScoped<IModelSpend, ModelSpending>();
        services.AddScoped<IMessageInterpreter, ClaudeInterpreter>();
        services.AddScoped<IQuestionAnswerer, ClaudeAnswerer>();
        services.AddScoped<IRosterReader, ClaudeRosterReader>();
        services.AddScoped<IDocumentTranscriber, ClaudeTranscriber>();

        services.AddScoped<ConversationEngine>();
        services.AddSingleton<IConversation, ConversationGateway>();
        services.AddScoped<IAnnouncementLog, AnnouncementLog>();
        services.AddJob<NoticeAnnouncement, NoticeBroadcast>();
        services.AddJob<PollAnnouncement, PollBroadcast>();
        services.AddJob<RequestUpdate, RequestUpdateSender>();
        services.AddJob<BookingUpdate, RequestUpdateSender>();

        services.AddScoped<DraftFiles>();
        services.AddScoped<IFileOwner>(sp => sp.GetRequiredService<DraftFiles>());
        services.AddScoped<IExpiringFiles>(sp => sp.GetRequiredService<DraftFiles>());
        return services;
    }
}
