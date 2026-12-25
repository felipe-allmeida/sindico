using System.Globalization;
using System.Text.Encodings.Web;
using System.Text.Json;
using Sindico.Common.Security;
using Sindico.Common.Time;

namespace Sindico.Audit.Infrastructure;

/// <summary>
///     Represents the first and the last day of a period, as calendar dates of the condo.
/// </summary>
/// <param name="From">The first day, or <see langword="null" /> for no start.</param>
/// <param name="To">The last day, whole, or <see langword="null" /> for no end.</param>
public sealed record AuditPeriod(DateOnly? From, DateOnly? To)
{
    /// <summary>
    ///     Gets the first instant of the period, or <see langword="null" /> when it has no start.
    /// </summary>
    public DateTimeOffset? Start => From is { } day ? CondoCalendar.StartOf(day) : null;

    /// <summary>
    ///     Gets the first instant after the period, or <see langword="null" /> when it has no end.
    /// </summary>
    public DateTimeOffset? End => To is { } day && day < DateOnly.MaxValue ? CondoCalendar.StartOf(day.AddDays(1)) : null;
}

/// <summary>
///     Provides what the searches of the audit share.
/// </summary>
public static class AuditSearch
{
    /// <summary>
    ///     The collation that compares text without telling capitals or accents apart.
    /// </summary>
    /// <remarks>
    ///     The recorded names are kept under it. The recorded values are not: a value is found whatever the capitals,
    ///     but with the accents it was written with.
    /// </remarks>
    public const string Loose = "Latin1_General_100_CI_AI";

    /// <summary>
    ///     Returns the text to search for, or <see langword="null" /> when nothing was typed.
    /// </summary>
    public static string? Clean(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();

    /// <summary>
    ///     Returns the given values without blanks, or an empty list for none.
    /// </summary>
    public static IReadOnlyList<string> Clean(string[]? values) =>
        values is null ? [] : [.. values.Where(v => !string.IsNullOrWhiteSpace(v)).Distinct(StringComparer.Ordinal)];

    /// <summary>
    ///     Returns whether a name holds the text, whatever the capitals and the accents.
    /// </summary>
    public static bool Holds(string name, string text) =>
        CultureInfo.InvariantCulture.CompareInfo.IndexOf(name, text, CompareOptions.IgnoreCase | CompareOptions.IgnoreNonSpace) >= 0;

    /// <summary>
    ///     Returns the forms a text takes inside the recorded values: as the change log writes it now, and as it
    ///     wrote it before, with every letter outside the basic alphabet as a code.
    /// </summary>
    public static (string Now, string Before) AsRecorded(string text) => (
        JsonEncodedText.Encode(text, JavaScriptEncoder.UnsafeRelaxedJsonEscaping).ToString(),
        JsonEncodedText.Encode(text).ToString());

    /// <summary>
    ///     Returns which of the given people have the text in their name.
    /// </summary>
    public static async Task<IReadOnlyList<Guid>> NamedAsync(
        IMemberDirectory members, IReadOnlyCollection<Guid> people, string text, CancellationToken ct) =>
        [.. (await members.NamesAsync(people, ct)).Where(n => Holds(n.Value, text)).Select(n => n.Key)];
}
