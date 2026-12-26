using Sindico.Common.Conversation;
using Sindico.Persistence.Jobs;
using Sindico.Common.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.Conversation.Infrastructure;

/// <summary>
///     Registers what tells people, in their conversation, of a notice, a poll or news of a request or a booking.
/// </summary>
public sealed class AnnouncementServices : IServiceRegistration
{
    public void Register(IServiceCollection services, IConfiguration config)
    {
        services.AddJob<NoticeAnnouncement, NoticeBroadcast>();
        services.AddJob<PollAnnouncement, PollBroadcast>();
        services.AddJob<RequestUpdate, RequestUpdateSender>();
        services.AddJob<BookingUpdate, RequestUpdateSender>();
        services.AddScoped<IAnnouncementLog, AnnouncementLog>();
    }
}
