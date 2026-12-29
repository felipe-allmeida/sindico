using Microsoft.Extensions.Logging;
using Sindico.Common.Email;

namespace Sindico.Common.Infrastructure.Email;

/// <summary>
///     An <see cref="IEmailSender" /> that writes the message to the log instead of sending it.
/// </summary>
/// <remarks>
///     Registered only in the Development environment.
/// </remarks>
public sealed class LogEmailSender(ILogger<LogEmailSender> logger) : IEmailSender
{
    public Task SendAsync(string to, string subject, string body, CancellationToken ct)
    {
        logger.LogInformation("E-mail not sent (development environment) to {To}: {Subject} | {Body}", to, subject, body);
        return Task.CompletedTask;
    }
}
