namespace Sindico.Common.Email;

/// <summary>
///     Represents how one e-mail to several people of a condo went, only in counts.
/// </summary>
/// <param name="Sent">People the e-mail was handed to the provider for. Whether they read it is not known.</param>
/// <param name="Failed">People the provider refused or could not be reached for.</param>
public sealed record MailOutcome(int Sent, int Failed)
{
    public static readonly MailOutcome None = new(0, 0);
}

/// <summary>
///     Sends one plain e-mail to people of the condo of the current request, each in a message of their own.
/// </summary>
/// <remarks>
///     <para>
///         Declared here and implemented by the identity module, which is the one that knows the address of each
///         person. Whoever calls it gives only the identifiers of the people and never sees an address. An
///         identifier that is not of a person of the current condo is left out.
///     </para>
///     <para>
///         It is called from inside a job of the queue: each person is recorded before the e-mail leaves, under
///         the name of the message, so a job tried again, or another job carrying the same message, never sends it
///         twice to the same person.
///     </para>
/// </remarks>
public interface IMemberMailer
{
    /// <summary>
    ///     Gets a value indicating whether e-mail can be sent.
    /// </summary>
    bool IsConfigured { get; }

    /// <summary>
    ///     Sends the e-mail to each person and returns how it went.
    /// </summary>
    /// <param name="message">What tells this message from every other of the condo, such as <c>notice:</c> and the identifier of the notice.</param>
    /// <param name="userIds">The people to send to.</param>
    /// <param name="subject">The subject, already in the language of the people.</param>
    /// <param name="body">The text, plain.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>
    ///     The counts. A person the message had already been recorded for counts as sent. Without a provider nothing
    ///     is sent and both counts are zero.
    /// </returns>
    Task<MailOutcome> SendAsync(string message, IReadOnlyCollection<Guid> userIds, string subject, string body, CancellationToken ct);
}
