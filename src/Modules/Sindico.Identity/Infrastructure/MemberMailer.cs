using System.Security.Cryptography;
using System.Text;
using Sindico.Common.Email;
using Sindico.Common.Jobs;
using Sindico.Identity.Domain;
using Sindico.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Sindico.Identity.Infrastructure;

/// <summary>
///     Sends one e-mail to people of the current condo, each in a message of their own, once.
/// </summary>
/// <remarks>
///     Only the members of the current condo are read, so the people of another building are never reached. The
///     address is never written to the log.
/// </remarks>
public sealed class MemberMailer(AppDbContext db, IEmailSender email, ISendOnce once, ILogger<MemberMailer> logger) : IMemberMailer
{
    public bool IsConfigured => email.IsConfigured;

    public async Task<MailOutcome> SendAsync(
        string message, IReadOnlyCollection<Guid> userIds, string subject, string body, CancellationToken ct)
    {
        if (!email.IsConfigured || userIds.Count == 0) return MailOutcome.None;

        var people = await (
            from m in db.Set<Membership>()
            where userIds.Contains(m.UserId)
            join u in db.Set<User>() on m.UserId equals u.Id
            orderby u.Id
            select new { u.Id, u.Email }).ToListAsync(ct);

        var (sent, failed) = (0, 0);
        foreach (var person in people.DistinctBy(p => p.Id))
        {
            // Recorded before it leaves: a job stopped right here leaves the person without the e-mail, never with two.
            if (!await once.FirstTimeOfAnyJobAsync(Recipient(message, person.Id), ct))
            {
                sent++;
                continue;
            }

            try
            {
                await email.SendAsync(person.Email, subject, body, ct);
                sent++;
            }
            catch (Exception e) when (e is not OperationCanceledException || !ct.IsCancellationRequested)
            {
                logger.LogError("An e-mail to a person of the condo could not be sent: {Kind}.", e.GetType().Name);
                failed++;
            }
        }

        return new MailOutcome(sent, failed);
    }

    private static string Recipient(string message, Guid userId) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes($"mail|{message}|{userId:N}")));
}
