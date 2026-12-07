namespace Sindico.Common.Service;

/// <summary>
///     Represents what the management service promised to a condo, in the numbers the other modules measure against.
/// </summary>
/// <param name="ResponseHours">The business hours the team has to give the first response to a request.</param>
/// <param name="RequiredQuotes">The number of quotes each hiring must have.</param>
public sealed record ServiceTerms(int ResponseHours, int RequiredQuotes)
{
    public const int DefaultResponseHours = 4;
    public const int DefaultRequiredQuotes = 3;

    /// <summary>
    ///     The terms of a condo whose contract was never changed.
    /// </summary>
    public static readonly ServiceTerms Default = new(DefaultResponseHours, DefaultRequiredQuotes);
}

/// <summary>
///     Reads the terms of the service contract of the condo of the session.
/// </summary>
/// <remarks>
///     Declared here so that the modules that measure a commitment do not reference the module that stores the
///     contract.
/// </remarks>
public interface IServiceTerms
{
    /// <summary>
    ///     Returns the terms in force now, or <see cref="ServiceTerms.Default" /> when the condo has no contract yet.
    /// </summary>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>The terms in force.</returns>
    Task<ServiceTerms> CurrentAsync(CancellationToken ct);
}
