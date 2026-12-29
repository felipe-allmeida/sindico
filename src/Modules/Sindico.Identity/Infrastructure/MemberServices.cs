using Sindico.Common.Import;
using Sindico.Common.Security;
using Sindico.Common.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.Identity.Infrastructure;

/// <summary>
///     Registers what answers about the people of a condo and changes who belongs to it.
/// </summary>
public sealed class MemberServices : IServiceRegistration
{
    public void Register(IServiceCollection services, IConfiguration config)
    {
        services.AddScoped<IMemberDirectory, MemberDirectory>();
        services.AddScoped<IMemberContacts, MemberContacts>();
        services.AddScoped<IResidentRegistry, ResidentRegistry>();
        // Who leaves the condo or changes e-mail: one desk does it, and every module that keeps something of the
        // person is told, in the same save. A unit with history in any module is kept.
        services.AddScoped<MemberDesk>();
        services.AddScoped<EmployeeDesk>();
        services.AddScoped<SharedAccounts>();
        services.AddScoped<IMembershipObserver, RememberedDeviceDepartures>();
        services.AddScoped<IMembershipObserver, PasswordDepartures>();
        services.AddScoped<IMemberExit, MemberExit>();
        services.AddScoped<IUnitHistory, EmployeeUnitHistory>();
        services.AddScoped<IPhoneDirectory, PhoneDirectory>();
        services.AddScoped<ITeamDirectory, TeamDirectory>();
        services.AddScoped<Sindico.Common.Email.IMemberMailer, MemberMailer>();
    }
}
