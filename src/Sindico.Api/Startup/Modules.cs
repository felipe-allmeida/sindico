using System.Reflection;

namespace Sindico.Api.Startup;

public static class Modules
{
    /// <summary>
    ///     Gets the assemblies of the modules loaded by the application.
    /// </summary>
    /// <remarks>
    ///     Endpoints and entity mappings are discovered from these assemblies. A new module is added to this list and
    ///     nowhere else.
    /// </remarks>
    public static readonly IReadOnlyList<Assembly> Assemblies =
    [
        typeof(Sindico.Identity.IdentityErrors).Assembly,
        typeof(Sindico.Audit.Domain.AccessLogEntry).Assembly,
        typeof(Sindico.Units.UnitErrors).Assembly,
        typeof(Sindico.Tickets.TicketErrors).Assembly,
        typeof(Sindico.Finance.FinanceErrors).Assembly,
        typeof(Sindico.Building.BuildingErrors).Assembly,
        typeof(Sindico.Service.ServiceErrors).Assembly,
        typeof(Sindico.Conversation.ConversationErrors).Assembly,
    ];
}
