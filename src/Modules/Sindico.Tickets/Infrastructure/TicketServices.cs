using Sindico.Common.Conversation;
using Sindico.Common.Security;
using Sindico.Common.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.Tickets.Infrastructure;

/// <summary>
///     Registers what opens requests from a conversation, warns the team of an urgent one and answers for the history of a unit.
/// </summary>
public sealed class TicketServices : IServiceRegistration
{
    public void Register(IServiceCollection services, IConfiguration config)
    {
        services.AddScoped<IUnitHistory, TicketUnitHistory>();
        services.AddScoped<UrgentAlert>();
        services.AddScoped<IRequestDesk, RequestDesk>();
    }
}
