using Sindico.Common.Conversation;
using Sindico.Common.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Sindico.Building.Infrastructure;

/// <summary>
///     Registers what shows the notices to a conversation.
/// </summary>
public sealed class NoticeServices : IServiceRegistration
{
    public void Register(IServiceCollection services, IConfiguration config)
    {
        services.AddScoped<INoticeBoard, NoticeBoard>();
    }
}
