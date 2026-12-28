using System.Globalization;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.RegularExpressions;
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
public static partial class AuditSearch
{
    private static readonly CultureInfo Brazil = CultureInfo.GetCultureInfo("pt-BR");

    [GeneratedRegex(@"^(R\$\s*)?(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$")]
    private static partial Regex Money();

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
    ///     Returns the forms a value typed as the screen shows it takes inside the recorded values: an amount of
    ///     money as its cents, and a day as the calendar date.
    /// </summary>
    /// <remarks>
    ///     An amount is one written with the currency or with cents, such as <c>R$ 310</c> or <c>310,00</c>; a number
    ///     alone is searched only as text. A choice, kept as a number, is not found by its name.
    /// </remarks>
    public static IReadOnlyList<string> AsValues(string text)
    {
        var typed = text.Trim();
        if (DateOnly.TryParseExact(typed, "dd/MM/yyyy", Brazil, DateTimeStyles.None, out var day))
            return [day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)];

        var money = Money().Match(typed);
        if (!money.Success || (!money.Groups[1].Success && !money.Groups[4].Success)) return [];
        var amount = decimal.Parse(typed.Replace("R$", "", StringComparison.Ordinal).Trim(), NumberStyles.Number, Brazil);
        if (amount > long.MaxValue / 100) return [];
        var cents = ((long)(amount * 100)).ToString(CultureInfo.InvariantCulture);
        // As the value before or the value after of a change, positive or negative.
        return [$"[{cents},", $",{cents}]", $"[-{cents},", $",-{cents}]"];
    }

    /// <summary>
    ///     Returns which of the given people have the text in their name.
    /// </summary>
    public static async Task<IReadOnlyList<Guid>> NamedAsync(
        IMemberDirectory members, IReadOnlyCollection<Guid> people, string text, CancellationToken ct) =>
        [.. (await members.NamesAsync(people, ct)).Where(n => Holds(n.Value, text)).Select(n => n.Key)];
}
