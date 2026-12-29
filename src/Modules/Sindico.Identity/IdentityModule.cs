using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Sindico.Common.Email;
using Sindico.Common.Import;
using Sindico.Common.Security;
using Sindico.Identity.Contracts;
using Sindico.Identity.Infrastructure;

namespace Sindico.Identity;

/// <summary>
///     Registers what the Identity module offers to the application.
/// </summary>
public static class IdentityModule
{
    /// <summary>
    ///     Registers the directories of people other modules ask, the desks that take a person out of the condo or
    ///     change an e-mail, and the sign-in through Google, Apple and Facebook.
    /// </summary>
    /// <remarks>
    ///     The issuer of session tokens is registered by the application, with the signing key.
    /// </remarks>
    public static IServiceCollection AddIdentityModule(this IServiceCollection services, IConfiguration config)
    {
        services.AddScoped<IMemberDirectory, MemberDirectory>();
        services.AddScoped<IMemberContacts, MemberContacts>();
        services.AddScoped<IResidentRegistry, ResidentRegistry>();
        services.AddScoped<IPhoneDirectory, PhoneDirectory>();
        services.AddScoped<ITeamDirectory, TeamDirectory>();
        services.AddScoped<IMemberMailer, MemberMailer>();

        // Who leaves the condo or changes e-mail: one desk does it, and every module that keeps something of the
        // person is told, in the same save. A unit with history in any module is kept.
        services.AddScoped<MemberDesk>();
        services.AddScoped<EmployeeDesk>();
        services.AddScoped<SharedAccounts>();
        services.AddScoped<IMemberExit, MemberExit>();
        services.AddScoped<IMembershipObserver, RememberedDeviceDepartures>();
        services.AddScoped<IMembershipObserver, PasswordDepartures>();
        services.AddScoped<IUnitHistory, EmployeeUnitHistory>();

        services.Configure<OnboardingOptions>(config.GetSection("Onboarding"));
        services.Configure<AdminOptions>(config.GetSection("Admin"));
        services.Configure<GoogleOptions>(config.GetSection("Google"));
        services.AddSingleton<IGoogleTokenValidator, GoogleTokenValidator>();
        services.Configure<AppleOptions>(config.GetSection("Apple"));
        services.AddSingleton<IAppleTokenValidator, AppleTokenValidator>();
        services.Configure<FacebookOptions>(config.GetSection("Facebook"));
        services.AddHttpClient<IFacebookTokenValidator, FacebookTokenValidator>();
        return services;
    }
}
