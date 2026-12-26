using Sindico.Persistence.Jobs;
using Sindico.Common.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.Building.Infrastructure;

/// <summary>
///     Registers what reminds the team of a deadline of the building.
/// </summary>
public sealed class ObligationServices : IServiceRegistration
{
    public void Register(IServiceCollection services, IConfiguration config)
    {
        services.AddJob<ObligationReminder, ObligationReminderSender>();
    }
}
