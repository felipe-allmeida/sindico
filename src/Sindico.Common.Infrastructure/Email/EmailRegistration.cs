using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Sindico.Common.Email;

namespace Sindico.Common.Infrastructure.Email;

/// <summary>
///     Chooses the <see cref="IEmailSender" /> the application sends e-mail with.
/// </summary>
/// <remarks>
///     The only place that knows which provider is in use: replacing the provider is a new sender in this folder and
///     a change to <see cref="AddEmail" />.
/// </remarks>
public static class EmailRegistration
{
    /// <summary>
    ///     Registers the e-mail sender: Resend when its key and sender are both set; otherwise the message is only
    ///     logged in Development and refused elsewhere.
    /// </summary>
    public static IServiceCollection AddEmail(this IServiceCollection services, IConfiguration config, IHostEnvironment env)
    {
        var section = config.GetSection(ResendOptions.SectionName);
        var resend = section.Get<ResendOptions>() ?? new ResendOptions();
        if (resend.IsConfigured)
        {
            services.Configure<ResendOptions>(section);
            services.AddHttpClient<IEmailSender, ResendEmailSender>(http => http.Timeout = TimeSpan.FromSeconds(10));
        }
        else if (env.IsDevelopment())
            services.AddSingleton<IEmailSender, LogEmailSender>();
        else
            services.AddSingleton<IEmailSender, MissingEmailSender>();

        return services;
    }
}
