using Microsoft.Extensions.DependencyInjection;
using Sindico.Common.Conversation;
using Sindico.Common.Files;
using Sindico.Common.Security;
using Sindico.Tickets.Infrastructure;

namespace Sindico.Tickets;

/// <summary>
///     Registers what the Tickets module offers to the application.
/// </summary>
public static class TicketsModule
{
    /// <summary>
    ///     Registers the desk that opens and lists requests for channels outside the site, the alert of an urgent
    ///     request, and what the module answers about the history of a unit and the files it keeps.
    /// </summary>
    public static IServiceCollection AddTicketsModule(this IServiceCollection services)
    {
        services.AddScoped<UrgentAlert>();
        services.AddScoped<IRequestDesk, RequestDesk>();
        services.AddScoped<IUnitHistory, TicketUnitHistory>();
        services.AddScoped<IFileOwner, TicketFiles>();
        return services;
    }
}
