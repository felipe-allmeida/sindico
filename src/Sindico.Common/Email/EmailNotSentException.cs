namespace Sindico.Common.Email;

/// <summary>
///     The exception thrown when the e-mail provider refuses a message.
/// </summary>
/// <remarks>
///     Carries only the HTTP status: the text of the answer can repeat the recipient or the message.
/// </remarks>
public sealed class EmailNotSentException(int status) : Exception($"The e-mail provider refused the message with status {status}.")
{
    /// <summary>
    ///     Gets the HTTP status code the provider answered with.
    /// </summary>
    public int Status { get; } = status;
}
