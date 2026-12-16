using Sindico.Common.Email;
using Sindico.Common.Security;
using Sindico.Tickets.Domain;
using Microsoft.Extensions.Localization;
using Microsoft.Extensions.Logging;

namespace Sindico.Tickets.Infrastructure;

/// <summary>
///     Alerts the team of the condo, by e-mail, that an urgent request was just opened.
/// </summary>
/// <remarks>
///     Only the people who handle requests in the condo of the request are written to. Alerting is best effort: the
///     request is already saved, and a failure is logged without the address. A text message (SMS) is not sent yet,
///     because no provider was chosen.
/// </remarks>
public sealed class UrgentAlert(
    ITeamDirectory team, IEmailSender email, IStringLocalizer<UrgentAlert> text, TimeProvider clock, ILogger<UrgentAlert> logger)
{
    /// <summary>
    ///     The subject of the e-mail.
    /// </summary>
    /// <remarks>
    ///     <c>{0}</c> is the protocol number and <c>{1}</c> is the name of the condo.
    /// </remarks>
    public const string Subject = "Urgent request {0} in {1}";

    /// <summary>
    ///     The body of the e-mail.
    /// </summary>
    /// <remarks>
    ///     <c>{0}</c> is the protocol number, <c>{1}</c> the subject, <c>{2}</c> what the person wrote and <c>{3}</c>
    ///     the name of the condo.
    /// </remarks>
    public const string Body =
        "An urgent request was opened in {3}.\n\nProtocol {0}: {1}\n\n{2}\n\nIf there is danger to people, the emergency numbers are 193 (fire department) and 190 (police).";

    /// <summary>
    ///     Writes to each person of the team and stamps the alert on the request when at least one e-mail went out.
    /// </summary>
    /// <param name="ticket">The urgent request, already saved, so that it has its protocol number.</param>
    /// <param name="message">What the person wrote.</param>
    /// <returns>Whether any e-mail went out.</returns>
    public async Task<bool> SendAsync(Ticket ticket, string message, CancellationToken ct)
    {
        if (!email.IsConfigured) return false;
        var contacts = await team.HandlersAsync(ct);
        var subject = text[Subject, ticket.Number, contacts.CondoName];
        var body = text[Body, ticket.Number, ticket.Subject, message, contacts.CondoName];

        var sent = 0;
        foreach (var to in contacts.Emails)
        {
            try
            {
                await email.SendAsync(to, subject, body, ct);
                sent++;
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                logger.LogError("The alert of an urgent request could not be e-mailed: {Kind}.", e.GetType().Name);
            }
        }

        if (sent > 0) ticket.RecordAlert(clock.GetUtcNow());
        return sent > 0;
    }
}
