using Sindico.Common.Email;

namespace Sindico.Common.Infrastructure.Email;

/// <summary>
///     An <see cref="IEmailSender" /> that always throws because no e-mail provider is configured.
/// </summary>
/// <remarks>
///     Registered outside Development until a real provider exists, so a missing configuration fails instead of
///     silently dropping messages.
/// </remarks>
public sealed class MissingEmailSender : IEmailSender
{
    public bool IsConfigured => false;

    public Task SendAsync(string to, string subject, string body, CancellationToken ct) =>
        throw new InvalidOperationException("No e-mail provider is configured.");
}
