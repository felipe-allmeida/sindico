namespace Sindico.Common.Infrastructure.Email;

/// <summary>
///     Options of sending e-mail through Resend.
/// </summary>
public sealed class ResendOptions
{
    /// <summary>
    ///     The configuration section these options are read from.
    /// </summary>
    public const string SectionName = "Resend";

    /// <summary>
    ///     Gets or sets the API key of the Resend account.
    /// </summary>
    /// <remarks>
    ///     A secret: it comes from the environment or other configuration, never from the repository, and is
    ///     never logged.
    /// </remarks>
    public string ApiKey { get; set; } = "";

    /// <summary>
    ///     Gets or sets the sender every message goes out as, for example <c>Sindico &lt;no-reply@example.com&gt;</c>.
    /// </summary>
    /// <remarks>
    ///     Its domain must be verified at Resend.
    /// </remarks>
    public string From { get; set; } = "";

    /// <summary>
    ///     Gets a value indicating whether Resend is configured: both the key and the sender are set.
    /// </summary>
    public bool IsConfigured => !string.IsNullOrWhiteSpace(ApiKey) && !string.IsNullOrWhiteSpace(From);
}
