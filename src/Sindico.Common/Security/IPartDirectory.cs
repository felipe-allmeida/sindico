namespace Sindico.Common.Security;

/// <summary>
///     Answers which parts a building is divided in and which of them a person belongs to.
/// </summary>
/// <remarks>
///     A part is one of the condos that share a building, such as the residential, the commercial and the parking
///     ones. A building that is a single condo has no part. Declared here and implemented by the units module, so
///     that other modules can ask without referencing it.
/// </remarks>
public interface IPartDirectory
{
    /// <summary>
    ///     Returns the parts that have at least one unit, in alphabetical order.
    /// </summary>
    Task<IReadOnlyList<string>> AllAsync(CancellationToken ct);

    /// <summary>
    ///     Returns the parts of the units a person is linked to.
    /// </summary>
    Task<IReadOnlyList<string>> OfUserAsync(Guid userId, CancellationToken ct);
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
