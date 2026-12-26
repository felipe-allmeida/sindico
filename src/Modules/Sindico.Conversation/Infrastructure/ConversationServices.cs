using Sindico.Common.Conversation;
using Sindico.Common.Import;
using Sindico.Common.Knowledge;
using Sindico.Common.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.Conversation.Infrastructure;

/// <summary>
///     Registers the conversation with the assistant: who reads a message, who answers it and who talks to the other modules.
/// </summary>
public sealed class ConversationServices : IServiceRegistration
{
    public void Register(IServiceCollection services, IConfiguration config)
    {
        services.AddScoped<IRosterReader, ClaudeRosterReader>();
        services.AddScoped<IDocumentTranscriber, ClaudeTranscriber>();
        services.AddScoped<IQuestionAnswerer, ClaudeAnswerer>();
        services.AddScoped<IMessageInterpreter, ClaudeInterpreter>();
        services.AddScoped<ConversationEngine>();
        services.AddSingleton<IConversation, ConversationGateway>();
    }
}
