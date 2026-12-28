using Sindico.Common.Security;
using Sindico.Common.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.Finance.Infrastructure;

/// <summary>
///     Registers what answers for the history of a unit in the accounts and follows the condos of the building.
/// </summary>
public sealed class FinanceServices : IServiceRegistration
{
    public void Register(IServiceCollection services, IConfiguration config)
    {
        services.AddScoped<IPartObserver, PartAccounts>();
        services.AddScoped<IUnitHistory, PaymentUnitHistory>();
    }
}
