namespace Sindico.Common.Email;

public interface IEmailSender
{
    /// <summary>
    ///     Gets a value indicating whether messages can be sent.
    /// </summary>
    bool IsConfigured => true;

    Task SendAsync(string to, string subject, string body, CancellationToken ct);
}
