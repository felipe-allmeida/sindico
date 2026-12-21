namespace Sindico.Common.Email;

/// <summary>
///     The exception thrown when the e-mail provider refuses a message or does not answer in time.
/// </summary>
/// <remarks>
///     Carries only the HTTP status, or that the time ran out: the text of the answer can repeat the recipient or the message.
/// </remarks>
public sealed class EmailNotSentException : Exception
{
    /// <summary>
    ///     Creates the exception for a message the provider refused.
    /// </summary>
    /// <param name="status">The HTTP status code the provider answered with.</param>
    public EmailNotSentException(int status) : base($"The e-mail provider refused the message with status {status}.") => Status = status;

    /// <summary>
    ///     Creates the exception for a message the provider did not answer about in time.
    /// </summary>
    /// <param name="timeout">The exception that ended the wait.</param>
    public EmailNotSentException(TimeoutException timeout) : base("The e-mail provider did not answer in time.", timeout) { }

    /// <summary>
    ///     Gets the HTTP status code the provider answered with, or <see langword="null" /> when it did not answer.
    /// </summary>
    public int? Status { get; }
}
