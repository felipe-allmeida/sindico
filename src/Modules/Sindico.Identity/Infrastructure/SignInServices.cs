using Sindico.Identity.Contracts;
using Sindico.Common.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.Identity.Infrastructure;

/// <summary>
///     Registers the settings of the ways to sign in and who checks the tokens of the providers.
/// </summary>
public sealed class SignInServices : IServiceRegistration
{
    public void Register(IServiceCollection services, IConfiguration config)
    {
        services.Configure<OnboardingOptions>(config.GetSection("Onboarding"));
        services.Configure<AdminOptions>(config.GetSection("Admin"));
        services.Configure<GoogleOptions>(config.GetSection("Google"));
        services.AddSingleton<IGoogleTokenValidator, GoogleTokenValidator>();
        services.Configure<AppleOptions>(config.GetSection("Apple"));
        services.AddSingleton<IAppleTokenValidator, AppleTokenValidator>();
        services.Configure<FacebookOptions>(config.GetSection("Facebook"));
        services.AddHttpClient<IFacebookTokenValidator, FacebookTokenValidator>();
    }
}
