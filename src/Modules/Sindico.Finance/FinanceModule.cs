using Microsoft.Extensions.DependencyInjection;
using Sindico.Common.Files;
using Sindico.Common.Security;
using Sindico.Finance.Infrastructure;

namespace Sindico.Finance;

/// <summary>
///     Registers what the Finance module offers to the application.
/// </summary>
public static class FinanceModule
{
    /// <summary>
    ///     Registers what the module answers about the accounts of a part, the history of a unit and the files it
    ///     keeps.
    /// </summary>
    public static IServiceCollection AddFinanceModule(this IServiceCollection services)
    {
        services.AddScoped<IPartObserver, PartAccounts>();
        services.AddScoped<IUnitHistory, PaymentUnitHistory>();
        services.AddScoped<IFileOwner, FinanceFiles>();
        return services;
    }
}
