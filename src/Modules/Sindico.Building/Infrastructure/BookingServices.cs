using Sindico.Common.Conversation;
using Sindico.Common.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.Building.Infrastructure;

/// <summary>
///     Registers the desk of the bookings, for the panel and for a conversation.
/// </summary>
public sealed class BookingServices : IServiceRegistration
{
    public void Register(IServiceCollection services, IConfiguration config)
    {
        services.AddScoped<BookingDesk>();
        services.AddScoped<IBookingDesk>(sp => sp.GetRequiredService<BookingDesk>());
    }
}
