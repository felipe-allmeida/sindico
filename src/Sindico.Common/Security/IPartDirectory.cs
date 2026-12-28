namespace Sindico.Common.Security;

/// <summary>
///     Answers which parts a building is divided in and which of them a person belongs to.
/// </summary>
/// <remarks>
///     A part is one of the condos that share a building, such as the residential, the commercial and the parking
///     ones. A building that is a single condo has no part. Declared here and implemented by the units module, which
///     keeps the list of the parts, so that other modules can ask without referencing it.
/// </remarks>
public interface IPartDirectory
{
    /// <summary>
    ///     Returns the parts registered for the building, in the order the team gave them, whether or not they
    ///     have units yet.
    /// </summary>
    Task<IReadOnlyList<string>> AllAsync(CancellationToken ct);

    /// <summary>
    ///     Returns the parts of the units a person is linked to.
    /// </summary>
    Task<IReadOnlyList<string>> OfUserAsync(Guid userId, CancellationToken ct);
}

/// <summary>
///     Follows the parts of the building of the current request in what a module keeps under the name of a part.
/// </summary>
/// <remarks>
///     Declared here and implemented by every module that keeps something by the name of a part: the accounts keep
///     each entry under the account of a part. The units module calls every registered observer inside the
///     transaction that changes the list of the parts, so the name never changes in one place only.
/// </remarks>
public interface IPartObserver
{
    /// <summary>
    ///     Returns whether the module keeps anything under the name of the part.
    /// </summary>
    /// <param name="part">The normalized name of the part.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns><see langword="true" /> when removing the part would leave something of the module without it.</returns>
    Task<bool> IsUsedAsync(string part, CancellationToken ct);

    /// <summary>
    ///     Moves what the module keeps under one name of a part to another name.
    /// </summary>
    /// <param name="from">The normalized name until now.</param>
    /// <param name="to">The new normalized name, or an empty text when the building becomes a single condo.</param>
    /// <param name="ct">A <see cref="CancellationToken" /> to observe while waiting for the task to complete.</param>
    /// <returns>A task that represents the asynchronous operation.</returns>
    Task RenamedAsync(string from, string to, CancellationToken ct);
}

public static class PartLabel
{
    public const int MaxLength = 20;

    /// <summary>
    ///     Returns the label in upper case, trimmed and with single spaces, so that "residencial" and
    ///     " Residencial " are the same part. Nothing becomes the empty label, which means no part.
    /// </summary>
    public static string Normalize(string? label) =>
        string.Join(' ', (label ?? "").Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries)).ToUpperInvariant();
}
