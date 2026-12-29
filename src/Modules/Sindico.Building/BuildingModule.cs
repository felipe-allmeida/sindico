using Microsoft.Extensions.DependencyInjection;
using Sindico.Building.Infrastructure;
using Sindico.Common.Conversation;
using Sindico.Common.Files;
using Sindico.Common.Knowledge;
using Sindico.Common.Security;
using Sindico.Persistence.Jobs;

namespace Sindico.Building;

/// <summary>
///     Registers what the Building module offers to the application.
/// </summary>
public static class BuildingModule
{
    /// <summary>
    ///     Registers the desks of bookings and polls, the notices and the knowledge of the building that channels
    ///     outside the site read, the jobs that read a document and send the reminder of an obligation, and what
    ///     the module answers when a person leaves, about the history of a unit and about the files it keeps.
    /// </summary>
    public static IServiceCollection AddBuildingModule(this IServiceCollection services)
    {
        services.AddScoped<BookingDesk>();
        services.AddScoped<IBookingDesk>(sp => sp.GetRequiredService<BookingDesk>());
        services.AddScoped<BookingCancellation>();
        services.AddScoped<PollDesk>();
        services.AddScoped<IBallotBox, BallotBox>();
        services.AddScoped<INoticeBoard, NoticeBoard>();
        services.AddScoped<IBuildingKnowledge, BuildingKnowledge>();

        services.AddScoped<BookingDepartures>();
        services.AddScoped<IMembershipObserver>(sp => sp.GetRequiredService<BookingDepartures>());
        services.AddScoped<IUpcomingBookings>(sp => sp.GetRequiredService<BookingDepartures>());
        services.AddScoped<IUnitHistory, BuildingUnitHistory>();
        services.AddScoped<IFileOwner, BuildingFiles>();

        services.AddScoped<DocumentReader>();
        services.AddJob<DocumentToRead, DocumentReader>();
        services.AddJob<ObligationReminder, ObligationReminderSender>();
        return services;
    }
}
