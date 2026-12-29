using System.Reflection;
using Sindico.Persistence;

namespace Sindico.Api.Startup;

public static class Modules
{
    /// <summary>
    ///     Gets the assemblies of the modules loaded by the application.
    /// </summary>
    /// <remarks>
    ///     Endpoints and entity mappings are discovered from these assemblies. A new module is added to this list,
    ///     and its services are registered by the call to its <c>Add&lt;Name&gt;Module</c> in <see cref="Core" />.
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

    /// <summary>
    ///     Gets the assemblies with persistence mappings, including references between modules.
    /// </summary>
    public static readonly ModelAssemblies EntityMappings = new([.. Assemblies, typeof(Modules).Assembly]);
}
