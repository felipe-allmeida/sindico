using Sindico.Common.Conversation;
using Sindico.Common.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.Building.Infrastructure;

/// <summary>
///     Registers the desk of the polls and the ballot box of a conversation.
/// </summary>
public sealed class PollServices : IServiceRegistration
{
    public void Register(IServiceCollection services, IConfiguration config)
    {
        services.AddScoped<PollDesk>();
        services.AddScoped<IBallotBox, BallotBox>();
    }
}
